import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { verifyAccessToken } from "../utils/tokens.js";
import { bindRealtime } from "./events.js";
const db=new PrismaClient();
export function createRealtime(server:HttpServer){
 const origin=process.env.CLIENT_ORIGIN??"http://localhost:5173";
 const io=new Server(server,{cors:{origin,credentials:true},allowRequest:(req,callback)=>callback(null,req.headers.origin===origin)});
 bindRealtime(io);
 io.use(async(socket,next)=>{try{const header=socket.handshake.headers.cookie??"";const encoded=header.split(";").map(x=>x.trim()).find(x=>x.startsWith("ordyn_access="))?.slice("ordyn_access=".length);if(!encoded)throw new Error();const claims=verifyAccessToken(decodeURIComponent(encoded));const session=await db.session.findFirst({where:{id:claims.sid,userId:claims.sub,expiresAt:{gt:new Date()}},select:{id:true}});if(!session)throw new Error();socket.data.identity=claims;next()}catch{next(new Error("Unauthorized"))}});
 io.on("connection",socket=>{const claims=socket.data.identity as {sub:string;sid:string;exp:number};void socket.join(`user:${claims.sub}`);const check=async()=>{const session=await db.session.findFirst({where:{id:claims.sid,userId:claims.sub,expiresAt:{gt:new Date()}},select:{id:true}});if(!session||claims.exp*1000<=Date.now()){socket.disconnect(true);return false}return true};socket.on("workspace:join",async(value:unknown,ack?: (result:{ok:boolean})=>void)=>{try{const parsed=z.string().uuid().safeParse(value);if(!parsed.success||!await check())return ack?.({ok:false});const member=await db.workspaceMember.findUnique({where:{workspaceId_userId:{workspaceId:parsed.data,userId:claims.sub}},select:{id:true}});if(!member)return ack?.({ok:false});await socket.join(`workspace:${parsed.data}`);ack?.({ok:true})}catch{ack?.({ok:false})}});const timer=setInterval(()=>{void (async()=>{try{if(!await check())return;for(const room of socket.rooms){if(!room.startsWith("workspace:"))continue;const workspaceId=room.slice(10);const member=await db.workspaceMember.findUnique({where:{workspaceId_userId:{workspaceId,userId:claims.sub}},select:{id:true}});if(!member)await socket.leave(room)}}catch{socket.disconnect(true)}})()},30000);socket.on("disconnect",()=>clearInterval(timer));});
 return io;
}
