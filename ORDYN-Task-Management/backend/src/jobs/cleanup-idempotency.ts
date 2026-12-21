import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { cleanupIdempotency } from "../lib/idempotency.js";
const db=new PrismaClient();
try{const result=await cleanupIdempotency(db);console.log(`Removed ${result.count} expired idempotency records`)}catch{console.error("Idempotency cleanup failed");process.exitCode=1}finally{await db.$disconnect()}
