import { Router } from "express";
import type { Request, ErrorRequestHandler } from "express";

import {
  Prisma,
  PrismaClient,
  WorkspaceRole,
} from "@prisma/client";

import { z } from "zod";

import { authenticate } from "../../middleware/authenticate.js";
import { csrfProtection } from "../../middleware/csrf.js";
import { requireWorkspace } from "../../middleware/workspaceAuth.js";
import { uuid, ParameterError } from "../../lib/params.js";
import { createOpaqueToken, hashToken } from "../../utils/tokens.js";
import { workspaceNotification } from "../notifications/generation.js";
import { publishUser,publishWorkspace,removeWorkspaceUser } from "../../realtime/events.js";
import { sendInvitationEmail } from "../../services/email.service.js";
import { mayInvite,mayAccept,invitationLink } from "./invitations.policy.js";
import {executeIdempotent,parseIdempotencyKey,IdempotencyError} from "../../lib/idempotency.js";
import {lockWorkspaceAttachments} from "../tasks/attachment-lock.js";

const prisma = new PrismaClient();

const router = Router();

// ==========================================
// VALIDATION SCHEMAS
// ==========================================

const createWorkspaceSchema = z.object({
  name: z.string().trim().min(1).max(160),

  slug: z
    .string()
    .trim()
    .min(3)
    .max(180)
    .regex(/^[a-z0-9-]+$/),
});

const updateWorkspaceSchema =
  createWorkspaceSchema.partial();

const updateMemberRoleSchema = z.object({
  role: z.nativeEnum(WorkspaceRole),
});

// ==========================================
// WORKSPACE ERROR CLASS
// ==========================================

class WorkspaceRouteError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "WorkspaceRouteError";
  }
}

// ==========================================
// WORKSPACE CONTEXT VALIDATION
// ==========================================

function getWorkspaceContext(req: Request) {
  const workspaceId = uuid(
    req.params.workspaceId,
    "workspaceId"
  );

  if (
    !req.workspace ||
    req.workspace.id !== workspaceId
  ) {
    throw new WorkspaceRouteError(
      403,
      "WORKSPACE_FORBIDDEN",
      "You do not have access to this workspace."
    );
  }

  return req.workspace;
}

// ==========================================
// AUTHENTICATION AND CSRF
// ==========================================

router.use(authenticate, csrfProtection);

// ==========================================
// GET ALL USER WORKSPACES
// ==========================================

router.get(
  "/",
  async (req, res, next) => {
    try {
      const userId = req.auth!.userId;

      const data = await prisma.workspace.findMany({
        where: {
          members: {
            some: {
              userId,
            },
          },
        },

        include: {
          members: {
            where: {
              userId,
            },

            select: {
              role: true,
            },
          },
        },

        orderBy: {
          createdAt: "asc",
        },
      });

      res.json({
        data,
      });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// CREATE WORKSPACE
// ==========================================

router.post(
  "/",
  async (req, res, next) => {
    try {
      const input =
        createWorkspaceSchema.parse(req.body);

      const userId = req.auth!.userId;

      const workspace =
        await prisma.$transaction(
          async (transaction) => {
            const createdWorkspace =
              await transaction.workspace.create({
                data: input,
              });

            await transaction.workspaceMember.create({
              data: {
                workspaceId: createdWorkspace.id,

                userId,

                role: WorkspaceRole.OWNER,
              },
            });

            return createdWorkspace;
          }
        );

      res.status(201).json({
        data: workspace,
      });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// GET WORKSPACE DETAILS
// ==========================================

router.get(
  "/:workspaceId",
  requireWorkspace(),
  async (req, res, next) => {
    try {
      const workspace = getWorkspaceContext(req);

      const data =
        await prisma.workspace.findUnique({
          where: {
            id: workspace.id,
          },

          include: {
            members: {
              include: {
                user: {
                  select: {
                    id: true,
                    email: true,
                    displayName: true,
                  },
                },
              },
            },
          },
        });

      if (!data) {
        res.status(404).json({
          error: {
            code: "WORKSPACE_NOT_FOUND",
            message: "Workspace not found.",
          },
        });

        return;
      }

      res.json({
        data,
      });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// UPDATE WORKSPACE
// ==========================================

router.patch(
  "/:workspaceId",
  requireWorkspace("ADMIN"),
  async (req, res, next) => {
    try {
      const workspace = getWorkspaceContext(req);

      const input =
        updateWorkspaceSchema.parse(req.body);

      if (Object.keys(input).length === 0) {
        throw new WorkspaceRouteError(
          400,
          "EMPTY_UPDATE",
          "At least one workspace field must be provided."
        );
      }

      const data = await prisma.workspace.update({
        where: {
          id: workspace.id,
        },

        data: input,
      });

      res.json({
        data,
      });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// DELETE WORKSPACE
// OWNER ONLY
// ==========================================

router.delete(
  "/:workspaceId",
  requireWorkspace("OWNER"),
  async (req, res, next) => {
    try {
      const workspace = getWorkspaceContext(req);

      const userId = req.auth!.userId;

      const result = await prisma.$transaction(async tx=>{
        await lockWorkspaceAttachments(tx,workspace.id);
        const attached=await tx.taskAttachment.count({where:{task:{workspaceId:workspace.id}}});
        if(attached)throw new WorkspaceRouteError(409,"ATTACHMENTS_EXIST","Remove workspace attachments before deleting it.");
        return tx.workspace.deleteMany({
          where: {
            id: workspace.id,

            members: {
              some: {
                userId,
                role: WorkspaceRole.OWNER,
              },
            },
          },
        });
      });

      if (result.count === 0) {
        res.status(403).json({
          error: {
            code: "WORKSPACE_DELETE_FORBIDDEN",
            message:
              "Workspace not found or deletion is not permitted.",
          },
        });

        return;
      }

      res.status(204).end();
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// GET WORKSPACE MEMBERS
// ==========================================

router.get(
  "/:workspaceId/members",
  requireWorkspace(),
  async (req, res, next) => {
    try {
      const workspace = getWorkspaceContext(req);

      const data =
        await prisma.workspaceMember.findMany({
          where: {
            workspaceId: workspace.id,
          },

          include: {
            user: {
              select: {
                id: true,
                email: true,
                displayName: true,
              },
            },
          },
        });

      res.json({
        data,
      });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// UPDATE WORKSPACE MEMBER ROLE
// ==========================================

router.patch(
  "/:workspaceId/members/:userId",

  requireWorkspace("ADMIN"),

  async (req, res, next) => {
    try {
      const workspace = getWorkspaceContext(req);

      const workspaceId = workspace.id;

      // Validate Express 5 route parameter.

      const userId = uuid(
        req.params.userId,
        "userId"
      );

      const { role } =
        updateMemberRoleSchema.parse(req.body);

      const isOwner =
        workspace.role === WorkspaceRole.OWNER;

      // Only owners can assign administrator
      // or owner privileges.

      if (
        !isOwner &&
        (
          role === WorkspaceRole.OWNER ||
          role === WorkspaceRole.ADMIN
        )
      ) {
        throw new WorkspaceRouteError(
          403,
          "ROLE_FORBIDDEN",
          "Only an owner can assign administrator or owner privileges."
        );
      }

      const target =
        await prisma.workspaceMember.findUnique({
          where: {
            workspaceId_userId: {
              workspaceId,
              userId,
            },
          },
        });

      if (!target) {
        throw new WorkspaceRouteError(
          404,
          "MEMBER_NOT_FOUND",
          "Workspace member not found."
        );
      }

      // Owner roles must be managed through
      // an explicit ownership-transfer workflow.

      if (target.role === WorkspaceRole.OWNER) {
        throw new WorkspaceRouteError(
          409,
          "OWNER_REQUIRED",
          "Owner roles must be managed through ownership transfer."
        );
      }

      // Administrators cannot modify
      // another administrator.

      if (
        !isOwner &&
        target.role === WorkspaceRole.ADMIN
      ) {
        throw new WorkspaceRouteError(
          403,
          "ROLE_FORBIDDEN",
          "Only an owner can modify an administrator."
        );
      }

      const allowedTargetRoles: WorkspaceRole[] =
        isOwner
          ? [
              WorkspaceRole.ADMIN,
              WorkspaceRole.MEMBER,
              WorkspaceRole.VIEWER,
            ]
          : [
              WorkspaceRole.MEMBER,
              WorkspaceRole.VIEWER,
            ];

      const result = await prisma.$transaction(async tx => {
        const data = await tx.workspaceMember.update({
          where: {
            workspaceId_userId: {
              workspaceId,
              userId,
            },

            role: {
              in: allowedTargetRoles,
            },
          },

          data: {
            role,
          },
        });
        const notification=target.role!==role?await workspaceNotification(tx,{actorId:req.auth!.userId,recipientId:userId,title:"Your workspace role changed"}):null;
        return {data,notification};
      });
      if(result.notification)void publishUser(userId,"notification:created",{notificationId:result.notification.id});
      if(target.role!==role)void publishWorkspace(workspaceId,"workspace:role-changed",{userId});

      res.json({
        data:result.data,
      });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// REMOVE WORKSPACE MEMBER
// ==========================================

router.delete(
  "/:workspaceId/members/:userId",

  requireWorkspace("ADMIN"),

  async (req, res, next) => {
    try {
      const workspace = getWorkspaceContext(req);

      const workspaceId = workspace.id;

      // Validate Express 5 route parameter.

      const userId = uuid(
        req.params.userId,
        "userId"
      );

      const isOwner =
        workspace.role === WorkspaceRole.OWNER;

      const target =
        await prisma.workspaceMember.findUnique({
          where: {
            workspaceId_userId: {
              workspaceId,
              userId,
            },
          },
        });

      if (!target) {
        throw new WorkspaceRouteError(
          404,
          "MEMBER_NOT_FOUND",
          "Workspace member not found."
        );
      }

      if (target.role === WorkspaceRole.OWNER) {
        throw new WorkspaceRouteError(
          409,
          "OWNER_REQUIRED",
          "Transfer ownership before removing an owner."
        );
      }

      if (
        !isOwner &&
        target.role === WorkspaceRole.ADMIN
      ) {
        throw new WorkspaceRouteError(
          403,
          "ROLE_FORBIDDEN",
          "Only an owner can remove an administrator."
        );
      }

      const allowedTargetRoles: WorkspaceRole[] =
        isOwner
          ? [
              WorkspaceRole.ADMIN,
              WorkspaceRole.MEMBER,
              WorkspaceRole.VIEWER,
            ]
          : [
              WorkspaceRole.MEMBER,
              WorkspaceRole.VIEWER,
            ];

      const { result,notification } = await prisma.$transaction(async tx => {
        const result = await tx.workspaceMember.deleteMany({
          where: {
            workspaceId,
            userId,

            role: {
              in: allowedTargetRoles,
            },
          },
        });
        const notification=result.count===1?await workspaceNotification(tx,{actorId:req.auth!.userId,recipientId:userId,title:"Your workspace membership ended"}):null;
        return {result,notification};
      });

      if (result.count !== 1) {
        throw new WorkspaceRouteError(
          409,
          "MEMBER_CHANGED",
          "Workspace membership changed. Please retry."
        );
      }

      await removeWorkspaceUser(workspaceId,userId);
      if(notification)void publishUser(userId,"notification:created",{notificationId:notification.id});
      void publishWorkspace(workspaceId,"workspace:member-removed",{userId});
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  }
);

// Invitation lists expose metadata only; bearer token hashes are never returned.
router.get("/:workspaceId/invitations", requireWorkspace("ADMIN"), async (req,res,next) => {
  try {
    const workspace=getWorkspaceContext(req);
    const data=await prisma.workspaceInvitation.findMany({where:{workspaceId:workspace.id},select:{id:true,email:true,role:true,expiresAt:true},orderBy:{expiresAt:"asc"}});
    res.json({data});
  } catch(error) { next(error); }
});

// Invitations are stored as hashes. Delivery is intentionally not simulated when SMTP is unavailable.
router.post("/:workspaceId/invitations", requireWorkspace("ADMIN"), async (req,res,next) => {
  try {
    const workspace=getWorkspaceContext(req);
    const input=z.object({email:z.string().trim().email().transform(v=>v.toLowerCase()),role:z.nativeEnum(WorkspaceRole).default(WorkspaceRole.MEMBER)}).parse(req.body);
    const raw=createOpaqueToken(),expiresAt=new Date(Date.now()+7*24*60*60_000),actorId=req.auth!.userId;
    const link=invitationLink(process.env.CLIENT_ORIGIN??"http://localhost:5173",raw);
    const result=await executeIdempotent(prisma,{userId:actorId,operation:"invitation.create",key:parseIdempotencyKey(req.header("Idempotency-Key")),payload:{workspaceId:workspace.id,input}},async tx=>{
      const actor=await tx.workspaceMember.findUnique({where:{workspaceId_userId:{workspaceId:workspace.id,userId:actorId}},select:{role:true}});
      if(!actor||!mayInvite(actor.role,input.role))throw new WorkspaceRouteError(403,"ROLE_FORBIDDEN","You cannot invite this role.");
      const invitee=await tx.user.findUnique({where:{email:input.email},select:{id:true}});
      if(invitee&&await tx.workspaceMember.findUnique({where:{workspaceId_userId:{workspaceId:workspace.id,userId:invitee.id}},select:{id:true}}))throw new WorkspaceRouteError(409,"ALREADY_MEMBER","This user already belongs to the workspace.");
      const invitation=await tx.workspaceInvitation.create({data:{workspaceId:workspace.id,email:input.email,role:input.role,tokenHash:hashToken(raw),expiresAt},select:{id:true,expiresAt:true}});
      const notification=invitee?await workspaceNotification(tx,{actorId,recipientId:invitee.id,title:"You have a workspace invitation",type:"INVITATION"}):null;
      return {status:201,body:JSON.parse(JSON.stringify({data:invitation,delivery:"unavailable_on_replay",message:"The original invitation link is not recoverable; request a new invitation if needed."})),effects:{invitation,notification}};
    });
    res.set("Cache-Control","no-store");res.set("Referrer-Policy","no-referrer");
    if(result.replayed){res.set("Idempotency-Replayed","true");return res.status(result.status).json(result.body)}
    if(!result.effects)throw new Error("Missing invitation result");
    if(result.effects.notification)void publishUser(result.effects.notification.userId,"notification:created",{notificationId:result.effects.notification.id});
    const delivered=await sendInvitationEmail(input.email,link);
    res.status(201).json({data:result.effects.invitation,delivery:delivered?"email":"manual",...(delivered?{}:{manualInvitationLink:link})});
  } catch(error) { next(error); }
});

router.post("/invitations/accept", async (req,res,next) => {
  try {
    const token=z.object({token:z.string().min(20).max(256)}).parse(req.body).token,tokenHash=hashToken(token),userId=req.auth!.userId;
    const result=await prisma.$transaction(async tx=>{
      const invitation=await tx.workspaceInvitation.findUnique({where:{tokenHash}});
      if(!invitation||invitation.expiresAt<=new Date())throw new WorkspaceRouteError(400,"INVITATION_INVALID","Invitation is invalid or expired.");
      const user=await tx.user.findUnique({where:{id:userId},select:{id:true,email:true,emailVerifiedAt:true}});
      if(!mayAccept(invitation.email,user))throw new WorkspaceRouteError(403,"INVITATION_FORBIDDEN","A verified email matching the invitation is required.");
      const consumed=await tx.workspaceInvitation.deleteMany({where:{id:invitation.id,tokenHash,expiresAt:{gt:new Date()}}});
      if(consumed.count!==1)throw new WorkspaceRouteError(400,"INVITATION_INVALID","Invitation is invalid or expired.");
      await tx.workspaceMember.upsert({where:{workspaceId_userId:{workspaceId:invitation.workspaceId,userId}},create:{workspaceId:invitation.workspaceId,userId,role:invitation.role},update:{}});
      const owners=await tx.workspaceMember.findMany({where:{workspaceId:invitation.workspaceId,role:WorkspaceRole.OWNER,userId:{not:userId}},select:{userId:true}});
      const notifications=[];for(const owner of owners){const notification=await workspaceNotification(tx,{actorId:userId,recipientId:owner.userId,title:"A workspace invitation was accepted"});if(notification)notifications.push(notification)}
      return {workspaceId:invitation.workspaceId,notifications};
    });
    for(const notification of result.notifications)void publishUser(notification.userId,"notification:created",{notificationId:notification.id});
    void publishWorkspace(result.workspaceId,"workspace:member-added",{userId});
    res.status(204).end();
  } catch(error) { next(error); }
});

router.delete("/:workspaceId/invitations/:invitationId",requireWorkspace("ADMIN"),async(req,res,next)=>{try{const workspace=getWorkspaceContext(req);const invitationId=uuid(req.params.invitationId,"invitationId");const result=await prisma.workspaceInvitation.deleteMany({where:{id:invitationId,workspaceId:workspace.id}});res.status(result.count?204:404).end()}catch(error){next(error)}});

router.post("/:workspaceId/transfer-ownership",requireWorkspace("OWNER"),async(req,res,next)=>{try{const workspace=getWorkspaceContext(req);const targetId=z.object({userId:z.string().uuid()}).parse(req.body).userId; if(targetId===req.auth!.userId) throw new WorkspaceRouteError(400,"OWNER_INVALID","Choose a different member.");const notification=await prisma.$transaction(async tx=>{const target=await tx.workspaceMember.findUnique({where:{workspaceId_userId:{workspaceId:workspace.id,userId:targetId}}});if(!target)throw new WorkspaceRouteError(404,"MEMBER_NOT_FOUND","Target member not found.");await tx.workspaceMember.update({where:{workspaceId_userId:{workspaceId:workspace.id,userId:targetId}},data:{role:WorkspaceRole.OWNER}});await tx.workspaceMember.update({where:{workspaceId_userId:{workspaceId:workspace.id,userId:req.auth!.userId}},data:{role:WorkspaceRole.ADMIN}});return workspaceNotification(tx,{actorId:req.auth!.userId,recipientId:targetId,title:"Workspace ownership transferred to you"})});if(notification)void publishUser(targetId,"notification:created",{notificationId:notification.id});void publishWorkspace(workspace.id,"workspace:ownership-transferred",{userId:targetId});res.status(204).end()}catch(error){next(error)}});

router.post("/:workspaceId/leave",requireWorkspace(),async(req,res,next)=>{try{const workspace=getWorkspaceContext(req);if(workspace.role===WorkspaceRole.OWNER)throw new WorkspaceRouteError(409,"OWNER_REQUIRED","Transfer ownership before leaving.");await prisma.workspaceMember.delete({where:{workspaceId_userId:{workspaceId:workspace.id,userId:req.auth!.userId}}});await removeWorkspaceUser(workspace.id,req.auth!.userId);void publishWorkspace(workspace.id,"workspace:member-removed",{userId:req.auth!.userId});res.status(204).end()}catch(error){next(error)}});

// ==========================================
// WORKSPACE ERROR HANDLER
// ==========================================

const workspaceErrorHandler: ErrorRequestHandler = (
  error: unknown,
  _req,
  res,
  next
) => {
  if(error instanceof IdempotencyError){res.status(error.status).json({error:{code:error.code,message:"Invalid or conflicting idempotency key."}});return;}
  if (error instanceof ParameterError) {
    res.status(400).json({
      error: {
        code: "INVALID_PARAMETER",
        message: error.message,
      },
    });

    return;
  }

  if (error instanceof WorkspaceRouteError) {
    res.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
      },
    });

    return;
  }

  if (error instanceof z.ZodError) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message:
          "One or more workspace request fields are invalid.",
      },
    });

    return;
  }

  if (
    error instanceof Prisma.PrismaClientKnownRequestError
  ) {
    if (error.code === "P2002") {
      res.status(409).json({
        error: {
          code: "WORKSPACE_CONFLICT",
          message:
            "A workspace with this identifier already exists.",
        },
      });

      return;
    }

    if (error.code === "P2025") {
      res.status(404).json({
        error: {
          code: "RESOURCE_NOT_FOUND",
          message:
            "The requested resource no longer exists or has changed.",
        },
      });

      return;
    }
  }

  next(error);
};

router.use(workspaceErrorHandler);

export default router;
