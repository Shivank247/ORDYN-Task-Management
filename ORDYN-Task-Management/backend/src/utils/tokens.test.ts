import { describe,it,expect,beforeAll } from "vitest";
import jwt from "jsonwebtoken";
import { signAccessToken,verifyAccessToken } from "./tokens.js";
beforeAll(()=>{process.env.JWT_ACCESS_SECRET="test-only-secret-with-more-than-32-characters"});
describe("session-bound access",()=>{it("round trips session identity",()=>{expect(verifyAccessToken(signAccessToken("user","session"))).toMatchObject({sub:"user",sid:"session",typ:"access"})});it("rejects pre-session tokens",()=>{const token=jwt.sign({sub:"user",typ:"access"},process.env.JWT_ACCESS_SECRET!,{issuer:"ordyn",expiresIn:"1h"});expect(()=>verifyAccessToken(token)).toThrow()});it("rejects expired tokens",()=>{const token=jwt.sign({sub:"user",sid:"session",typ:"access"},process.env.JWT_ACCESS_SECRET!,{issuer:"ordyn",expiresIn:-1});expect(()=>verifyAccessToken(token)).toThrow()})});
