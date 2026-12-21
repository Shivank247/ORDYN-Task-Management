import { PrismaClient } from "@prisma/client";
import { reminderType,shouldNotify } from "./reminders.policy.js";
import { publishUser } from "../realtime/events.js";

/** Each reminder claim and notification are committed together. No external delivery is implied. */
export async function processReminders(db:PrismaClient,now=new Date(),limit=100) {
 const due=await db.reminder.findMany({where:{sentAt:null,remindAt:{lte:now}},select:{id:true},take:limit,orderBy:{remindAt:"asc"}});let processed=0;
 for(const {id} of due){const result=await db.$transaction(async tx=>{const reminder=await tx.reminder.findUnique({where:{id},include:{task:{select:{title:true,dueAt:true,status:true,workspaceId:true}},user:{select:{settings:{select:{notificationsEnabled:true}}}}}});if(!reminder||reminder.sentAt||reminder.remindAt>now)return {claimed:false,notification:null};const claim=await tx.reminder.updateMany({where:{id,sentAt:null,remindAt:{lte:now}},data:{sentAt:now}});if(claim.count!==1)return {claimed:false,notification:null};const member=await tx.workspaceMember.findUnique({where:{workspaceId_userId:{workspaceId:reminder.task.workspaceId,userId:reminder.userId}},select:{id:true}});let notification=null;if(shouldNotify(Boolean(member),reminder.user.settings?.notificationsEnabled!==false,reminder.task.status)){const type=reminderType(reminder.task.dueAt,now);notification=await tx.notification.create({data:{userId:reminder.userId,type,title:type==="TASK_OVERDUE"?"Task overdue":"Task reminder",body:reminder.task.title},select:{id:true,userId:true}})}return {claimed:true,notification}});if(result.claimed)processed++;if(result.notification)void publishUser(result.notification.userId,"notification:created",{notificationId:result.notification.id})}return processed;
}
