import { describe,it,expect } from "vitest";
import { WorkspaceRole } from "@prisma/client";
import { invitationLink,mayAccept,mayInvite } from "./invitations.policy.js";
describe("invitation policy",()=>{
 it("prevents admins from inviting privileged roles",()=>{expect(mayInvite(WorkspaceRole.ADMIN,WorkspaceRole.OWNER)).toBe(false);expect(mayInvite(WorkspaceRole.ADMIN,WorkspaceRole.ADMIN)).toBe(false);expect(mayInvite(WorkspaceRole.ADMIN,WorkspaceRole.MEMBER)).toBe(true)});
 it("requires a verified matching address",()=>{expect(mayAccept("person@example.com",{email:"Person@Example.com",emailVerifiedAt:new Date()})).toBe(true);expect(mayAccept("person@example.com",{email:"person@example.com",emailVerifiedAt:null})).toBe(false);expect(mayAccept("person@example.com",{email:"other@example.com",emailVerifiedAt:new Date()})).toBe(false)});
 it("keeps the bearer token in the URL fragment",()=>{const url=new URL(invitationLink("https://ordyn.example","secret-token"));expect(url.search).toBe("");expect(url.hash).toBe("#token=secret-token")});
});
