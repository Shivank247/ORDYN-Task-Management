import type { NextFunction, Request, Response } from "express";
import { PrismaClient, WorkspaceRole } from "@prisma/client";
import { uuid, ParameterError } from "../lib/params.js";
const prisma=new PrismaClient();
declare global { namespace Express { interface Request { workspace?: { id:string; role:WorkspaceRole } } } }
const rank:Record<WorkspaceRole,number>={VIEWER:0,MEMBER:1,ADMIN:2,OWNER:3};
export const requireWorkspace=(minimum:WorkspaceRole="VIEWER")=>async(req:Request,res:Response,next:NextFunction)=>{try{const workspaceId=uuid(req.params.workspaceId??req.body?.workspaceId??req.query.workspaceId,"workspaceId");const member=await prisma.workspaceMember.findUnique({where:{workspaceId_userId:{workspaceId,userId:req.auth!.userId}}});if(!member||rank[member.role]<rank[minimum])return res.status(403).json({error:{code:"WORKSPACE_FORBIDDEN",message:"Workspace access denied"}});req.workspace={id:workspaceId,role:member.role};next()}catch(e){if(e instanceof ParameterError)return res.status(400).json({error:{code:"INVALID_PARAMETER",message:e.message}});next(e)}};
