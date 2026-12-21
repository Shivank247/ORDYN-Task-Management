import {promises as fs} from "node:fs";
const keyPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/** Inventory only: never follows links, reads file content, or deletes anything. */
export async function auditAttachmentFiles(directory:string,referenced:ReadonlySet<string>){
 const missing=new Set(referenced);let orphanFiles=0,unexpectedEntries=0;
 const stream=await fs.opendir(directory);
 for await(const entry of stream){if(!entry.isFile()||!keyPattern.test(entry.name)){unexpectedEntries++;continue}if(missing.has(entry.name))missing.delete(entry.name);else orphanFiles++}
 return {referenced:referenced.size,missingFiles:missing.size,orphanFiles,unexpectedEntries};
}
