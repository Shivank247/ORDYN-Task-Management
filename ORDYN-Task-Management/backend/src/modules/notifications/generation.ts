import type { Prisma } from "@prisma/client";

export function shouldNotifyAssignment(actorId:string,assigneeId:string|null,previousAssigneeId?:string|null){return Boolean(assigneeId&&assigneeId!==actorId&&assigneeId!==previousAssigneeId)}
export function shouldNotifyWorkspace(actorId:string,recipientId:string,enabled:boolean){return actorId!==recipientId&&enabled}
export async function workspaceNotification(tx:Prisma.TransactionClient,input:{actorId:string;recipientId:string;title:string;type?:"INVITATION"|"ACTIVITY"}) {if(!shouldNotifyWorkspace(input.actorId,input.recipientId,true))return null;const user=await tx.user.findUnique({where:{id:input.recipientId},select:{settings:{select:{notificationsEnabled:true}}}});if(!user||!shouldNotifyWorkspace(input.actorId,input.recipientId,user.settings?.notificationsEnabled!==false))return null;return tx.notification.create({data:{userId:input.recipientId,type:input.type??"ACTIVITY",title:input.title},select:{id:true,userId:true}})}

/** Must be called inside the transaction that performed the associated mutation. */
export async function assignmentNotification(tx:Prisma.TransactionClient,input:{workspaceId:string;actorId:string;assigneeId:string|null;previousAssigneeId?:string|null}) {
 const {workspaceId,actorId,assigneeId,previousAssigneeId}=input;
 if(!assigneeId||!shouldNotifyAssignment(actorId,assigneeId,previousAssigneeId))return null;
 const member=await tx.workspaceMember.findUnique({where:{workspaceId_userId:{workspaceId,userId:assigneeId}},select:{user:{select:{settings:{select:{notificationsEnabled:true}}}}}});
 if(!member||member.user.settings?.notificationsEnabled===false)return null;
 return tx.notification.create({data:{userId:assigneeId,type:"TASK_ASSIGNED",title:"Task assigned to you"},select:{id:true,userId:true}});
}
