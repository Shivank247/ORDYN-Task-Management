import type { NextFunction, Request, Response } from "express";
import { verifyAccessToken } from "../utils/tokens.js";
import { PrismaClient } from "@prisma/client";
const db=new PrismaClient();
declare global { namespace Express { interface Request { auth?: { userId: string; sessionId:string } } } }
export async function authenticate(req: Request,res: Response,next: NextFunction) { let payload;try { const token=req.cookies?.ordyn_access ?? req.header("authorization")?.replace(/^Bearer\s+/i,""); if(!token)throw new Error();payload=verifyAccessToken(token); } catch {return res.status(401).json({error:{code:"UNAUTHENTICATED",message:"Authentication required"}})}try{const session=await db.session.findFirst({where:{id:payload.sid,userId:payload.sub,expiresAt:{gt:new Date()}},select:{id:true}});if(!session)return res.status(401).json({error:{code:"UNAUTHENTICATED",message:"Authentication required"}});req.auth={userId:payload.sub,sessionId:payload.sid};next()}catch(e){next(e)} }
