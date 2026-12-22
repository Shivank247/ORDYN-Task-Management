import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createServer, type Server as HttpServer } from "node:http";
import { randomUUID } from "node:crypto";
import { io as client, type Socket } from "socket.io-client";
import type { Server } from "socket.io";

// Real Socket.IO transport with a deterministic in-memory authorization boundary;
// no Prisma connection or application data is involved.
const state = vi.hoisted(() => ({ sessions: new Set<string>(), members: new Set<string>() }));
vi.mock("@prisma/client", () => ({
  PrismaClient: class {
    session = { findFirst: async ({ where }: { where: { id: string; userId: string } }) =>
      state.sessions.has(`${where.id}:${where.userId}`) ? { id: where.id } : null };
    workspaceMember = { findUnique: async ({ where }: { where: { workspaceId_userId: { workspaceId: string; userId: string } } }) =>
      state.members.has(`${where.workspaceId_userId.workspaceId}:${where.workspaceId_userId.userId}`) ? { id: "member" } : null };
  }
}));

import { createRealtime } from "../src/realtime/socket.js";
import { disconnectSession, publishUser, publishWorkspace } from "../src/realtime/events.js";
import { signAccessToken } from "../src/utils/tokens.js";

const origin = "http://localhost:5173";
const workspace = randomUUID(), user = randomUUID(), other = randomUUID();
const sid = randomUUID(), otherSid = randomUUID();
let http: HttpServer, server: Server, endpoint: string;
const clients: Socket[] = [];
const oldSecret = process.env.JWT_ACCESS_SECRET, oldOrigin = process.env.CLIENT_ORIGIN;

function connect(token: string, requestOrigin = origin) {
  const socket = client(endpoint, { transports: ["websocket"], reconnection: false, timeout: 2000,
    extraHeaders: { Origin: requestOrigin, Cookie: `ordyn_access=${encodeURIComponent(token)}` } });
  clients.push(socket);
  return socket;
}
function connected(socket: Socket) {
  return new Promise<void>((resolve, reject) => { socket.once("connect", () => resolve()); socket.once("connect_error", reject); });
}
function join(socket: Socket, id: string) {
  return new Promise<{ ok: boolean }>((resolve, reject) => socket.timeout(2000).emit("workspace:join", id,
    (error: Error | null, result: { ok: boolean }) => error ? reject(error) : resolve(result)));
}
function received(socket: Socket, event: string) {
  return new Promise<unknown>((resolve, reject) => { const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), 2000); socket.once(event, value => { clearTimeout(timer); resolve(value); }); });
}

describe("authenticated Socket.IO transport with mocked persistence", () => {
  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = "socket-tests-only-secret-at-least-32-characters";
    process.env.CLIENT_ORIGIN = origin;
    state.sessions.add(`${sid}:${user}`); state.sessions.add(`${otherSid}:${other}`);
    state.members.add(`${workspace}:${user}`);
    http = createServer(); server = createRealtime(http);
    await new Promise<void>(resolve => http.listen(0, "127.0.0.1", resolve));
    const address = http.address(); if (!address || typeof address === "string") throw new Error("Missing local test address");
    endpoint = `http://127.0.0.1:${address.port}`;
  });
  afterAll(async () => {
    for (const socket of clients) socket.disconnect();
    if (server) await new Promise<void>(resolve => server.close(() => resolve()));
    if (oldSecret === undefined) delete process.env.JWT_ACCESS_SECRET; else process.env.JWT_ACCESS_SECRET = oldSecret;
    if (oldOrigin === undefined) delete process.env.CLIENT_ORIGIN; else process.env.CLIENT_ORIGIN = oldOrigin;
  });

  it("rejects invalid sessions and origins", async () => {
    const invalid = connect(signAccessToken(user, randomUUID()));
    const error = await new Promise<Error>(resolve => invalid.once("connect_error", resolve));
    expect(error.message).toBe("Unauthorized");
    const forbidden = connect(signAccessToken(user, sid), "http://untrusted.invalid");
    await expect(connected(forbidden)).rejects.toThrow();
  });

  it("revalidates a revoked session before delivering a personal event", async () => {
    const revokedUser = randomUUID(), revokedSession = randomUUID();
    state.sessions.add(`${revokedSession}:${revokedUser}`);
    const socket = connect(signAccessToken(revokedUser, revokedSession));
    await connected(socket);
    let deliveries = 0;
    socket.on("notification:created", () => deliveries++);
    state.sessions.delete(`${revokedSession}:${revokedUser}`);
    const disconnected = new Promise<void>(resolve => socket.once("disconnect", () => resolve()));
    await publishUser(revokedUser, "notification:created", { notificationId: "private" });
    await disconnected;
    expect(deliveries).toBe(0);
    expect(socket.connected).toBe(false);
  });

  it("rejects a workspace subscription after session revocation", async () => {
    const revokedUser = randomUUID(), revokedSession = randomUUID();
    state.sessions.add(`${revokedSession}:${revokedUser}`);
    state.members.add(`${workspace}:${revokedUser}`);
    const socket = connect(signAccessToken(revokedUser, revokedSession));
    await connected(socket);
    state.sessions.delete(`${revokedSession}:${revokedUser}`);
    const result = await Promise.race([
      join(socket, workspace).catch(() => ({ ok: false })),
      new Promise<{ ok: boolean }>(resolve => socket.once("disconnect", () => resolve({ ok: false }))),
    ]);
    expect(result.ok).toBe(false);
    expect((await server.in(`workspace:${workspace}`).fetchSockets()).length).toBe(0);
    state.members.delete(`${workspace}:${revokedUser}`);
  });

  it("scopes workspace and personal events and enforces membership revocation", async () => {
    const member = connect(signAccessToken(user, sid)), outsider = connect(signAccessToken(other, otherSid));
    await Promise.all([connected(member), connected(outsider)]);
    expect(await join(member, workspace)).toEqual({ ok: true });
    expect(await join(outsider, workspace)).toEqual({ ok: false });
    let outsiderEvents = 0; outsider.on("task:updated", () => outsiderEvents++); outsider.on("notification:created", () => outsiderEvents++);
    const event = received(member, "task:updated");
    await publishWorkspace(workspace, "task:updated", { taskId: "task" });
    expect(await event).toEqual({ taskId: "task" });
    const notification = received(member, "notification:created");
    await publishUser(user, "notification:created", { notificationId: "notification" });
    expect(await notification).toEqual({ notificationId: "notification" });
    state.members.delete(`${workspace}:${user}`);
    await publishWorkspace(workspace, "task:updated", { taskId: "after-removal" });
    expect((await server.in(`workspace:${workspace}`).fetchSockets()).length).toBe(0);
    expect(outsiderEvents).toBe(0);
    const disconnected = new Promise<void>(resolve => member.once("disconnect", () => resolve()));
    await disconnectSession(sid); await disconnected;
    expect(member.connected).toBe(false);
  });
});
