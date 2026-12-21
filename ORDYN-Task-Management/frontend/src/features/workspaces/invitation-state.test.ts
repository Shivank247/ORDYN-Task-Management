import {describe,expect,it} from "vitest";
import {invitationDelivery,invitationFingerprint} from "./invitation-state";
describe("invitation retries and delivery",()=>{
 it("normalizes emails while separating workspace and role",()=>{expect(invitationFingerprint("w"," A@EXAMPLE.COM ","MEMBER")).toBe(invitationFingerprint("w","a@example.com","MEMBER"));expect(invitationFingerprint("w2","a@example.com","MEMBER")).not.toBe(invitationFingerprint("w","a@example.com","MEMBER"));expect(invitationFingerprint("w","a@example.com","ADMIN")).not.toBe(invitationFingerprint("w","a@example.com","MEMBER"))});
 it("never fabricates a link when a stored retry cannot replay one",()=>{expect(invitationDelivery({delivery:"unavailable_on_replay"}).link).toBe("");expect(invitationDelivery({delivery:"manual",manualInvitationLink:"private"}).link).toBe("private")});
});
