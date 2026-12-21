import {randomUUID} from "node:crypto";
import {promises as fs} from "node:fs";
import {constants as fsConstants} from "node:fs";
import path from "node:path";
import {TextDecoder} from "node:util";

export const MAX_ATTACHMENT_BYTES=5*1024*1024;
export class AttachmentInputError extends Error {}
export class AttachmentUnavailable extends Error {}
export function validateAttachment(fileName:string,bytes:Buffer){
 if(!fileName||fileName.length>180||fileName!==fileName.trim()||/[\\/\x00-\x1f\x7f]/.test(fileName)||fileName==="."||fileName==="..")throw new AttachmentInputError("Invalid file name.");
 if(!bytes.length||bytes.length>MAX_ATTACHMENT_BYTES)throw new AttachmentInputError("File must contain 1 byte to 5 MiB.");
 const ext=path.extname(fileName).toLowerCase();
 if(ext===".pdf"&&bytes.subarray(0,5).equals(Buffer.from("%PDF-")))return "application/pdf";
 if(ext===".png"&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return "image/png";
 if((ext===".jpg"||ext===".jpeg")&&bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return "image/jpeg";
 if(ext===".txt"){try{const text=new TextDecoder("utf-8",{fatal:true}).decode(bytes);if(!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text))return "text/plain"}catch{/* Invalid UTF-8. */}}
 throw new AttachmentInputError("Only valid PDF, PNG, JPEG and UTF-8 text files are accepted.");
}
export function storageDirectory(env:NodeJS.ProcessEnv=process.env){
 if(env.ATTACHMENT_STORAGE&&env.ATTACHMENT_STORAGE!=="filesystem")throw new AttachmentUnavailable("Attachment storage is not configured.");
 if(env.NODE_ENV==="production"&&(!env.ATTACHMENT_DIRECTORY||env.ATTACHMENT_STORAGE!=="filesystem"))throw new AttachmentUnavailable("Persistent attachment storage is not configured.");
 const configured=env.ATTACHMENT_DIRECTORY;if(configured&&!path.isAbsolute(configured))throw new AttachmentUnavailable("Attachment directory must be absolute.");
 const dir=path.resolve(configured??path.resolve(process.cwd(),"uploads","attachments"));
 if(dir.split(path.sep).some(part=>["public","dist"].includes(part.toLowerCase())))throw new AttachmentUnavailable("Attachment storage must be outside public and build directories.");
 return dir;
}
export function storageConfigured(env:NodeJS.ProcessEnv=process.env){try{storageDirectory(env);return true}catch{return false}}
function safeKey(key:string){if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key))throw new AttachmentInputError("Invalid storage key.");return key}
async function verifyDirectory(dir:string){const stat=await fs.lstat(dir),actual=await fs.realpath(dir);const normalize=(value:string)=>process.platform==="win32"?path.normalize(value).toLowerCase():path.normalize(value);if(!stat.isDirectory()||stat.isSymbolicLink()||normalize(actual)!==normalize(dir))throw new AttachmentUnavailable("Attachment storage must not use symbolic links.");if(process.platform!=="win32"&&(stat.mode&0o077)!==0)throw new AttachmentUnavailable("Attachment directory must be private to the service user.");return dir}
export async function existingAttachmentDirectory(){return verifyDirectory(storageDirectory())}
async function directory(){const dir=storageDirectory();await fs.mkdir(dir,{recursive:true,mode:0o700});return verifyDirectory(dir)}
export async function storeAttachment(bytes:Buffer){const key=randomUUID(),dir=await directory(),target=path.join(dir,key),handle=await fs.open(target,"wx",0o600);try{await handle.writeFile(bytes);await handle.close();return key}catch(error){await handle.close().catch(()=>{});await fs.rm(target,{force:true}).catch(()=>{});throw error}}
export async function readAttachment(key:string){const dir=await directory(),target=path.join(dir,safeKey(key));const info=await fs.lstat(target);if(!info.isFile()||info.isSymbolicLink())throw new AttachmentUnavailable("Attachment storage is unavailable.");const handle=await fs.open(target,fsConstants.O_RDONLY|(fsConstants.O_NOFOLLOW??0));try{const stat=await handle.stat();if(!stat.isFile()||stat.size>MAX_ATTACHMENT_BYTES)throw new AttachmentUnavailable("Attachment storage is unavailable.");return await handle.readFile()}finally{await handle.close()}}
export async function removeAttachment(key:string){const dir=await directory();await fs.rm(path.join(dir,safeKey(key)),{force:true})}
