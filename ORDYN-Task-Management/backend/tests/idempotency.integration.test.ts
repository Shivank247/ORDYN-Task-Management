import { afterAll,beforeAll,describe,expect,it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { executeIdempotent,IdempotencyError } from "../src/lib/idempotency.js";
import { allowIsolatedDatabase } from "./isolated-db-guard.js";

// Explicit opt-in and a separate test-named database are both required.
const url=process.env.TEST_DATABASE_URL;
const enabled=allowIsolatedDatabase({optIn:process.env.RUN_ISOLATED_DB_TESTS,testUrl:url,applicationUrl:process.env.DATABASE_URL,directUrl:process.env.DIRECT_URL});
describe.skipIf(!enabled)("isolated idempotency transactions",()=>{
 let db:PrismaClient;const userId=randomUUID();
 beforeAll(async()=>{if(!url)throw new Error("Isolated test database required");db=new PrismaClient({datasources:{db:{url}}});await db.user.create({data:{id:userId,email:`${userId}@example.invalid`,displayName:"Test"}})});
 afterAll(async()=>{await db.user.deleteMany({where:{id:userId}});await db.$disconnect()});
 it("serializes concurrent duplicates and rolls back failed work",async()=>{
  const options={userId,operation:"integration",key:"concurrent-key",payload:{value:1}};
  const work=async(tx:Parameters<Parameters<typeof db.$transaction>[0]>[0])=>{await tx.notification.create({data:{userId,type:"SYSTEM",title:"Test"}});return {status:201,body:{ok:true},effects:true}};
  const results=await Promise.all([executeIdempotent(db,options,work),executeIdempotent(db,options,work)]);
  expect(results.filter(r=>r.replayed)).toHaveLength(1);expect(await db.notification.count({where:{userId}})).toBe(1);
  await expect(executeIdempotent(db,{...options,payload:{value:2}},work)).rejects.toBeInstanceOf(IdempotencyError);
  await expect(executeIdempotent(db,{...options,key:"rollback-key"},async tx=>{await tx.notification.create({data:{userId,type:"SYSTEM",title:"Rollback"}});throw new Error("rollback")})).rejects.toThrow("rollback");
  expect(await db.notification.count({where:{userId,title:"Rollback"}})).toBe(0);
 });
});
