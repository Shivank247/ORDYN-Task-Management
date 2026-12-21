import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {PrismaClient} from "@prisma/client";
import {randomUUID} from "node:crypto";
import {allowIsolatedDatabase} from "./isolated-db-guard.js";
import {withScheduleLock} from "../src/modules/planner/schedule-lock.js";
import {validateRecovery} from "../src/modules/planner/recovery.service.js";
const url=process.env.TEST_DATABASE_URL;
const enabled=allowIsolatedDatabase({optIn:process.env.RUN_ISOLATED_DB_TESTS,testUrl:url,applicationUrl:process.env.DATABASE_URL,directUrl:process.env.DIRECT_URL});
describe.skipIf(!enabled)("isolated recovery transactions",()=>{
 const userId=randomUUID(),workspaceId=randomUUID(),taskId=randomUUID(),blockId=randomUUID();let db:PrismaClient;const now=new Date(),oldStart=new Date(now.getTime()-7200000),oldEnd=new Date(now.getTime()-3600000),start=new Date(now.getTime()+3600000),end=new Date(now.getTime()+7200000);
 beforeAll(async()=>{if(!url)throw new Error("Isolated test database required");db=new PrismaClient({datasources:{db:{url}}});await db.user.create({data:{id:userId,email:`${userId}@example.invalid`,displayName:"Isolated test"}});await db.workspace.create({data:{id:workspaceId,name:"Isolated test",slug:`test-${workspaceId}`}});await db.workspaceMember.create({data:{userId,workspaceId,role:"OWNER"}});await db.task.create({data:{id:taskId,workspaceId,creatorId:userId,assigneeId:userId,title:"Isolated recovery",estimatedMinutes:60}});await db.scheduleBlock.create({data:{id:blockId,userId,taskId,startsAt:oldStart,endsAt:oldEnd}})});
 afterAll(async()=>{if(db){await db.workspace.deleteMany({where:{id:workspaceId}});await db.user.deleteMany({where:{id:userId}});await db.$disconnect()}});
 it("allows only one concurrent replacement and leaves exactly one new block",async()=>{const replacement={blockId,taskId,oldStartsAt:oldStart.toISOString(),oldEndsAt:oldEnd.toISOString(),startsAt:start.toISOString(),endsAt:end.toISOString()};const attempt=()=>withScheduleLock(db,userId,async tx=>{const originals=await tx.scheduleBlock.findMany({where:{id:blockId,userId,task:{workspaceId}},include:{task:{include:{incoming:{include:{predecessor:{select:{id:true,status:true}}}}}}}});const proposed=validateRecovery([replacement],originals,[],userId,new Date());const removed=await tx.scheduleBlock.deleteMany({where:{id:blockId,userId}});if(removed.count!==1)throw new Error("RECOVERY_CONFLICT");return tx.scheduleBlock.create({data:{userId,taskId,startsAt:proposed[0].start,endsAt:proposed[0].end}})});const results=await Promise.allSettled([attempt(),attempt()]);expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(1);expect(await db.scheduleBlock.count({where:{userId,taskId}})).toBe(1);expect(await db.scheduleBlock.findUnique({where:{id:blockId}})).toBeNull()});
});
