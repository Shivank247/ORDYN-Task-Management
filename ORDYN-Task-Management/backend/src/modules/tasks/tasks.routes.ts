import { Router } from "express";
import type { ErrorRequestHandler } from "express";
import {
  PrismaClient,
  TaskPriority,
  TaskStatus,
} from "@prisma/client";
import type { Prisma } from "@prisma/client";
import { z } from "zod";

import { authenticate } from "../../middleware/authenticate.js";
import { csrfProtection } from "../../middleware/csrf.js";
import { requireWorkspace } from "../../middleware/workspaceAuth.js";
import { uuid, ParameterError } from "../../lib/params.js";
import { publishWorkspace,publishUser } from "../../realtime/events.js";
import { executeIdempotent,parseIdempotencyKey,IdempotencyError } from "../../lib/idempotency.js";
import { assignmentNotification } from "../notifications/generation.js";
import { lockWorkspaceAttachments } from "./attachment-lock.js";

const prisma = new PrismaClient();
const router = Router();

// ==========================================
// VALIDATION SCHEMAS
// ==========================================

const schema = z.object({
  title: z.string().trim().min(1).max(500),

  description: z.string().max(10000).nullable().optional(),

  status: z.nativeEnum(TaskStatus).optional(),

  priority: z.nativeEnum(TaskPriority).optional(),

  projectId: z.string().uuid().nullable().optional(),

  assigneeId: z.string().uuid().nullable().optional(),

  startsAt: z.coerce.date().nullable().optional(),

  dueAt: z.coerce.date().nullable().optional(),

  estimatedMinutes: z
    .number()
    .int()
    .positive()
    .nullable()
    .optional(),
});

const querySchema = z.object({
  page: z.coerce.number().int().positive().default(1),

  limit: z.coerce.number().int().min(1).max(100).default(25),

  search: z.string().trim().max(500).optional(),

  status: z.nativeEnum(TaskStatus).optional(),

  priority: z.nativeEnum(TaskPriority).optional(),

  projectId: z.string().uuid().optional(),

  assigneeId: z.string().uuid().optional(),

  dueFrom: z.string().datetime({ offset: true }).optional(),

  dueTo: z.string().datetime({ offset: true }).optional(),

  sort: z.enum(["createdAt", "dueAt", "title", "priority"]).default("createdAt"),

  direction: z.enum(["asc", "desc"]).default("desc"),
});

const bulkStatusSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),

  status: z.nativeEnum(TaskStatus),
});

const actionSchema = z.enum([
  "archive",
  "restore",
  "duplicate",
]);

// ==========================================
// TASK VALIDATION ERROR
// ==========================================

class TaskInputError extends Error {
  constructor(
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "TaskInputError";
  }
}

// ==========================================
// WORKSPACE REFERENCE VALIDATION
// ==========================================

async function validateTaskReferences(
  db: Prisma.TransactionClient,
  workspaceId: string,
  input: {
    projectId?: string | null;
    assigneeId?: string | null;
  }
): Promise<void> {
  if (input.projectId) {
    const project = await db.project.findFirst({
      where: {
        id: input.projectId,
        workspaceId,
      },
      select: {
        id: true,
      },
    });

    if (!project) {
      throw new TaskInputError(
        "INVALID_PROJECT",
        "The selected project does not belong to this workspace."
      );
    }
  }

  if (input.assigneeId) {
    const member = await db.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId: input.assigneeId,
        },
      },
      select: {
        id: true,
      },
    });

    if (!member) {
      throw new TaskInputError(
        "INVALID_ASSIGNEE",
        "The selected assignee is not a member of this workspace."
      );
    }
  }
}

// ==========================================
// DATE VALIDATION
// ==========================================

function validateTaskDates(
  startsAt?: Date | null,
  dueAt?: Date | null
): void {
  if (
    startsAt &&
    dueAt &&
    startsAt.getTime() > dueAt.getTime()
  ) {
    throw new TaskInputError(
      "INVALID_TASK_DATES",
      "The start date cannot be after the deadline."
    );
  }
}

// ==========================================
// AUTHENTICATION AND CSRF
// ==========================================

router.use(authenticate, csrfProtection);

// ==========================================
// GET ALL TASKS
// ==========================================

router.get(
  "/",
  requireWorkspace(),
  async (req, res, next) => {
    try {
      const query = querySchema.parse(req.query);

      const workspaceId = req.workspace!.id;

      const where: Prisma.TaskWhereInput = {
        workspaceId,

        ...(query.search
          ? {
              OR: [
                {
                  title: {
                    contains: query.search,
                    mode: "insensitive",
                  },
                },
                {
                  description: {
                    contains: query.search,
                    mode: "insensitive",
                  },
                },
              ],
            }
          : {}),

        ...(query.status
          ? {
              status: query.status,
            }
          : {}),

        ...(query.priority
          ? {
              priority: query.priority,
            }
          : {}),

        ...(query.projectId ? { projectId: query.projectId } : {}),
        ...(query.assigneeId ? { assigneeId: query.assigneeId } : {}),
        ...(query.dueFrom || query.dueTo ? { dueAt: { ...(query.dueFrom ? { gte: new Date(query.dueFrom) } : {}), ...(query.dueTo ? { lte: new Date(query.dueTo) } : {}) } } : {}),
      };

      const [data, total] = await prisma.$transaction([
        prisma.task.findMany({
          where,

          skip: (query.page - 1) * query.limit,

          take: query.limit,

          orderBy: [
            {
              [query.sort]: query.direction,
            },
            {
              id: "desc",
            },
          ],
        }),

        prisma.task.count({
          where,
        }),
      ]);

      res.json({
        data,

        meta: {
          page: query.page,
          limit: query.limit,
          total,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// CREATE TASK
// ==========================================

router.post(
  "/",
  requireWorkspace("MEMBER"),
  async (req, res, next) => {
    try {
      const input = schema.parse(req.body);

      const workspaceId = req.workspace!.id;

      const creatorId = req.auth!.userId;

      validateTaskDates(
        input.startsAt,
        input.dueAt
      );

      const result = await executeIdempotent(prisma,{userId:creatorId,operation:"task.create",key:parseIdempotencyKey(req.header("Idempotency-Key")),payload:{workspaceId,input}},
        async (transaction) => {
          await validateTaskReferences(
            transaction,
            workspaceId,
            input
          );

          const task=await transaction.task.create({
            data: {
              ...input,
              workspaceId,
              creatorId,
            },
          });
          const notification=await assignmentNotification(transaction,{workspaceId,actorId:creatorId,assigneeId:task.assigneeId});
          return {status:201,body:JSON.parse(JSON.stringify({data:task})),effects:{task,notification}};
        }
      );

      if(result.effects){const {task,notification}=result.effects;if(notification)void publishUser(notification.userId,"notification:created",{notificationId:notification.id});void publishWorkspace(workspaceId,"task:created",{taskId:task.id});}
      if(result.replayed)res.set("Idempotency-Replayed","true");res.status(result.status).json(result.body);
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// BULK TASK STATUS UPDATE
// ==========================================

router.post(
  "/bulk/status",
  requireWorkspace("MEMBER"),
  async (req, res, next) => {
    try {
      const input = bulkStatusSchema.parse(req.body);

      const workspaceId = req.workspace!.id;

      const result = await prisma.task.updateMany({
        where: {
          id: {
            in: input.ids,
          },

          workspaceId,
        },

        data: {
          status: input.status,
        },
      });

      if(result.count) void publishWorkspace(workspaceId,"task:bulk-status",{status:input.status});
      res.json({
        updated: result.count,
      });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// GET INDIVIDUAL TASK
// ==========================================

router.get(
  "/:taskId",
  requireWorkspace(),
  async (req, res, next) => {
    try {
      const id = uuid(
        req.params.taskId,
        "taskId"
      );

      const workspaceId = req.workspace!.id;

      const data = await prisma.task.findFirst({
        where: {
          id,
          workspaceId,
        },

        include: {
          subtasks: true,

          labels: {
            include: {
              label: true,
            },
          },
        },
      });

      if (!data) {
        res.status(404).json({
          error: {
            code: "TASK_NOT_FOUND",
            message: "Task not found.",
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
// UPDATE TASK
// ==========================================

router.patch(
  "/:taskId",
  requireWorkspace("MEMBER"),
  async (req, res, next) => {
    try {
      const id = uuid(
        req.params.taskId,
        "taskId"
      );

      const workspaceId = req.workspace!.id;

      const input = schema.partial().parse(req.body);

      if (Object.keys(input).length === 0) {
        throw new TaskInputError(
          "EMPTY_UPDATE",
          "At least one task field must be provided."
        );
      }

      const result = await prisma.$transaction(
        async (transaction) => {
          const existingTask =
            await transaction.task.findFirst({
              where: {
                id,
                workspaceId,
              },

              select: {
                id: true,
                startsAt: true,
                dueAt: true,
                assigneeId: true,
              },
            });

          if (!existingTask) {
            return null;
          }

          await validateTaskReferences(
            transaction,
            workspaceId,
            input
          );

          const startsAt =
            input.startsAt !== undefined
              ? input.startsAt
              : existingTask.startsAt;

          const dueAt =
            input.dueAt !== undefined
              ? input.dueAt
              : existingTask.dueAt;

          validateTaskDates(startsAt, dueAt);

          const updated=await transaction.task.updateMany({
            where: {
              id,
              workspaceId,
            },

            data: input,
          });
          const notification=updated.count&&input.assigneeId!==undefined?await assignmentNotification(transaction,{workspaceId,actorId:req.auth!.userId,assigneeId:input.assigneeId,previousAssigneeId:existingTask.assigneeId}):null;
          return {count:updated.count,notification};
        }
      );

      if (!result || result.count === 0) {
        res.status(404).json({
          error: {
            code: "TASK_NOT_FOUND",
            message: "Task not found.",
          },
        });

        return;
      }

      if(result.notification)void publishUser(result.notification.userId,"notification:created",{notificationId:result.notification.id});
      void publishWorkspace(workspaceId,"task:updated",{taskId:id});
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// DELETE TASK
// ==========================================

router.delete(
  "/:taskId",
  requireWorkspace("MEMBER"),
  async (req, res, next) => {
    try {
      const id = uuid(
        req.params.taskId,
        "taskId"
      );

      const workspaceId = req.workspace!.id;

      const result = await prisma.$transaction(async tx=>{
        await lockWorkspaceAttachments(tx,workspaceId);
        const attached=await tx.taskAttachment.count({where:{taskId:id,task:{workspaceId}}});
        if(attached)throw new TaskInputError("ATTACHMENTS_EXIST","Remove the task's attachments before deleting it.");
        return tx.task.deleteMany({where:{id,workspaceId}});
      });

      if (result.count === 0) {
        res.status(404).json({
          error: {
            code: "TASK_NOT_FOUND",
            message: "Task not found.",
          },
        });

        return;
      }

      void publishWorkspace(workspaceId,"task:deleted",{taskId:id});
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// ARCHIVE, RESTORE AND DUPLICATE TASK
// ==========================================

router.post(
  "/:taskId/:action",
  requireWorkspace("MEMBER"),
  async (req, res, next) => {
    try {
      const id = uuid(
        req.params.taskId,
        "taskId"
      );

      const action = actionSchema.parse(req.params.action);

      const workspaceId = req.workspace!.id;

      const task = await prisma.task.findFirst({
        where: {
          id,
          workspaceId,
        },
      });

      if (!task) {
        res.status(404).json({
          error: {
            code: "TASK_NOT_FOUND",
            message: "Task not found.",
          },
        });

        return;
      }

      // DUPLICATE TASK

      if (action === "duplicate") {
        const data = await prisma.task.create({
          data: {
            title: `${task.title.slice(0, 493)} (copy)`,

            description: task.description,

            workspaceId,

            creatorId: req.auth!.userId,

            status: TaskStatus.TODO,

            priority: task.priority,

            estimatedMinutes: task.estimatedMinutes,
          },
        });

        void publishWorkspace(workspaceId,"task:created",{taskId:data.id});
        res.status(201).json({
          data,
        });

        return;
      }

      // ARCHIVE OR RESTORE TASK

      const status =
        action === "archive"
          ? TaskStatus.ARCHIVED
          : TaskStatus.TODO;

      const result = await prisma.task.updateMany({
        where: {
          id,
          workspaceId,
        },

        data: {
          status,
        },
      });

      if (result.count === 0) {
        res.status(404).json({
          error: {
            code: "TASK_NOT_FOUND",
            message: "Task not found.",
          },
        });

        return;
      }

      void publishWorkspace(workspaceId,"task:updated",{taskId:id});
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// TYPED ERROR HANDLER
// ==========================================

const taskErrorHandler: ErrorRequestHandler = (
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

  if (error instanceof TaskInputError) {
    res.status(error.code==="ATTACHMENTS_EXIST"?409:400).json({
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
        message: "One or more request fields are invalid.",
      },
    });

    return;
  }

  next(error);
};

router.use(taskErrorHandler);

export default router;
