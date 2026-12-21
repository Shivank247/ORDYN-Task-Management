import { WorkspaceRole } from "@prisma/client";
export function mayInvite(actor:WorkspaceRole,requested:WorkspaceRole){return actor===WorkspaceRole.OWNER||(actor===WorkspaceRole.ADMIN&&(requested===WorkspaceRole.MEMBER||requested===WorkspaceRole.VIEWER))}
export function mayAccept(invitedEmail:string,user:{email:string;emailVerifiedAt:Date|null}|null){return Boolean(user?.emailVerifiedAt&&user.email.trim().toLowerCase()===invitedEmail.trim().toLowerCase())}
export function invitationLink(origin:string,token:string){const url=new URL("/invitations/accept",origin);url.hash=new URLSearchParams({token}).toString();return url.toString()}
