import type {Prisma} from "@prisma/client";
import {IdempotencyError} from "../../lib/idempotency.js";

/** Serialize attachment metadata changes with destructive task/workspace operations. */
export async function lockWorkspaceAttachments(tx:Prisma.TransactionClient,workspaceId:string){
 await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`ordyn-attachments:${workspaceId}`}, 0))::text`;
}
export async function requireAttachmentWriter(tx:Prisma.TransactionClient,workspaceId:string,userId:string){
 await tx.$queryRaw`SELECT id FROM "WorkspaceMember" WHERE "workspaceId"=${workspaceId}::uuid AND "userId"=${userId}::uuid FOR UPDATE`;
 const member=await tx.workspaceMember.findUnique({where:{workspaceId_userId:{workspaceId,userId}},select:{role:true}});
 if(!member||member.role==="VIEWER")throw new IdempotencyError(403,"WORKSPACE_FORBIDDEN");
}
