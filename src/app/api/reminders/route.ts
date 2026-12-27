import { Prisma } from "@prisma/client";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createReminderSubscriptionSchema, getReminderSchedule } from "@/modules/reminders/schema";

function errorResponse(code: string, message: string, status: number) {
  return Response.json({ error: { code, message } }, { status });
}

export async function POST(request: Request) {
  let sessionUser;
  try {
    sessionUser = await getSessionUser();
  } catch {
    return errorResponse("INTERNAL_ERROR", "Unable to verify the current session.", 500);
  }
  if (!sessionUser) {
    return errorResponse("UNAUTHENTICATED", "Authentication is required.", 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = createReminderSubscriptionSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid reminder subscription.", 400);
  }

  const { competitionId, windows, channel } = parsed.data;
  const userId = sessionUser.id;

  try {
    const result = await prisma.$transaction(async (transaction) => {
      const competition = await transaction.competition.findUnique({
        where: { id: competitionId },
        select: { id: true, status: true, registrationDeadline: true },
      });
      if (!competition || competition.status !== "APPROVED") return { error: "COMPETITION_NOT_FOUND" as const };

      const schedule = getReminderSchedule(competition.registrationDeadline, windows);
      if (schedule.length === 0) {
        return { error: "NO_FUTURE_REMINDERS" as const };
      }

      const idempotencyKeys = schedule.map(({ windowType }) => `${userId}:${competitionId}:${windowType}`);
      const existing = await transaction.reminder.findMany({
        where: { idempotencyKey: { in: idempotencyKeys } },
        select: { idempotencyKey: true },
      });
      const existingKeys = new Set(existing.map(({ idempotencyKey }) => idempotencyKey));
      const remindersToCreate = schedule
        .filter(({ windowType }) => !existingKeys.has(`${userId}:${competitionId}:${windowType}`))
        .map(({ windowType, scheduledAt }) => ({
          userId,
          competitionId,
          windowType,
          channel,
          scheduledAt,
          idempotencyKey: `${userId}:${competitionId}:${windowType}`,
        }));

      if (remindersToCreate.length === 0) {
        return { error: "ALREADY_SUBSCRIBED" as const };
      }

      const created = await transaction.reminder.createMany({ data: remindersToCreate });
      await transaction.competition.update({
        where: { id: competitionId },
        data: { reminderCount: { increment: created.count } },
      });

      const reminders = await transaction.reminder.findMany({
        where: { idempotencyKey: { in: remindersToCreate.map(({ idempotencyKey }) => idempotencyKey) } },
        orderBy: { scheduledAt: "asc" },
      });

      return { reminders, createdCount: created.count };
    });

    if ("error" in result) {
      if (result.error === "COMPETITION_NOT_FOUND") return errorResponse("COMPETITION_NOT_FOUND", "Approved competition not found.", 404);
      if (result.error === "NO_FUTURE_REMINDERS") return errorResponse("NO_FUTURE_REMINDERS", "All selected reminder times have already passed.", 400);
      return errorResponse("ALREADY_SUBSCRIBED", "Reminders for the selected windows already exist.", 409);
    }

    return Response.json({ data: result.reminders, createdCount: result.createdCount }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return errorResponse("REMINDER_ALREADY_EXISTS", "A reminder for one of these windows already exists.", 409);
      }
      if (error.code === "P2003") {
        return errorResponse("INVALID_RELATION", "The user or competition does not exist.", 400);
      }
    }
    return errorResponse("INTERNAL_ERROR", "Unable to create reminder subscription.", 500);
  }
}
