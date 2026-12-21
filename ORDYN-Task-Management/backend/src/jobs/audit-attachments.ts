import "dotenv/config";
import {PrismaClient} from "@prisma/client";
import {existingAttachmentDirectory} from "../modules/tasks/attachments.service.js";
import {auditAttachmentFiles} from "../modules/tasks/attachment-audit.js";
const db=new PrismaClient();
try{
 const directory=await existingAttachmentDirectory(),keys=new Set<string>();let cursor:string|undefined;
 do{const page=await db.taskAttachment.findMany({select:{id:true,storageKey:true},orderBy:{id:"asc"},take:500,...(cursor?{cursor:{id:cursor},skip:1}:{})});for(const item of page)keys.add(item.storageKey);cursor=page.length===500?page[page.length-1]?.id:undefined}while(cursor);
 const report=await auditAttachmentFiles(directory,keys);
 console.log(JSON.stringify({...report,note:"Read-only inventory; active writes can affect counts. Review during a quiescent window."}));
 if(report.missingFiles||report.orphanFiles||report.unexpectedEntries)process.exitCode=2;
}catch{console.error("Attachment inventory failed. Check storage and database access.");process.exitCode=1}finally{await db.$disconnect()}
