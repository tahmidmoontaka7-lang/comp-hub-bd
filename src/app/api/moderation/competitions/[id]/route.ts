import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const moderationActionSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  reason: z.string().trim().max(1000).optional(),
});

function errorResponse(code: string, message: string, status: number) {
  return Response.json({ error: { code, message } }, { status });
}

export async function PATCH(
  request: Request,
  context: RouteContext<"/api/moderation/competitions/[id]">,
) {
  const { id } = await context.params;
  if (!id) {
    return errorResponse("INVALID_COMPETITION_ID", "Competition ID is required.", 400);
  }

  let sessionUser;
  try {
    sessionUser = await getSessionUser();
  } catch {
    return errorResponse("INTERNAL_ERROR", "Unable to verify the current session.", 500);
  }
  if (!sessionUser) {
    return errorResponse("UNAUTHENTICATED", "Authentication is required.", 401);
  }
  if (sessionUser.role !== "ADMIN" && sessionUser.role !== "MODERATOR") {
    return errorResponse("FORBIDDEN", "Only an admin or moderator can review competitions.", 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = moderationActionSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid moderation request.", 400);
  }

  const { action, reason } = parsed.data;
  const actorId = sessionUser.id;

  try {
    const result = await prisma.$transaction(async (transaction) => {
      const updated = await transaction.competition.updateMany({
        where: { id, status: "PENDING" },
        data: { status: action === "APPROVE" ? "APPROVED" : "REJECTED" },
      });

      if (updated.count === 0) {
        const competition = await transaction.competition.findUnique({
          where: { id },
          select: { id: true },
        });
        return { error: competition ? "ALREADY_MODERATED" as const : "NOT_FOUND" as const };
      }

      const auditLog = await transaction.auditLog.create({
        data: {
          entityType: "Competition",
          entityId: id,
          actorId,
          action,
          reason: reason || null,
        },
      });

      const competition = await transaction.competition.findUniqueOrThrow({ where: { id } });
      return { competition, auditLog };
    });

    if ("error" in result) {
      if (result.error === "NOT_FOUND") {
        return errorResponse("NOT_FOUND", "Competition not found.", 404);
      }
      return errorResponse("ALREADY_MODERATED", "Competition is no longer pending moderation.", 409);
    }

    return Response.json({ data: result.competition, auditLog: result.auditLog });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return errorResponse("INVALID_RELATION", "The moderation actor or competition does not exist.", 400);
    }
    return errorResponse("INTERNAL_ERROR", "Unable to update competition moderation status.", 500);
  }
}
