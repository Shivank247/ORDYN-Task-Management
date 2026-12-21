import "dotenv/config";
import { app } from "./app.js";
import { PrismaClient } from "@prisma/client";
import { processRecurringTasks } from "./jobs/recurring-tasks.job.js";
import { processReminders } from "./jobs/reminders.job.js";
import { createRealtime } from "./realtime/socket.js";
const port = Number(process.env.PORT ?? 5000);
const server=app.listen(port, "0.0.0.0", () => console.log(`ORDYN API listening on ${port}`));
const io=createRealtime(server);
const workerDb=process.env.RECURRING_TASKS_ENABLED==="true"||process.env.REMINDERS_ENABLED==="true"?new PrismaClient():null;
let running=false;
const timer=workerDb?setInterval(()=>{if(running)return;running=true;void (async()=>{if(process.env.RECURRING_TASKS_ENABLED==="true")await processRecurringTasks(workerDb);if(process.env.REMINDERS_ENABLED==="true")await processReminders(workerDb)})().catch(()=>console.error("Background worker failed")).finally(()=>{running=false})},60_000):null;
async function shutdown(){if(timer)clearInterval(timer);io.close();server.close();if(workerDb)await workerDb.$disconnect()}
process.once("SIGTERM",()=>{void shutdown()});process.once("SIGINT",()=>{void shutdown()});
