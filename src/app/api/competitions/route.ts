import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createCompetitionSchema, normalizeTitle } from "@/modules/competitions/schema";

const listQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  division: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  gradeLevel: z.string().trim().min(1).optional(),
  mode: z.enum(["ONLINE", "OFFLINE", "HYBRID"]).optional(),
});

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

  const parsed = createCompetitionSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid request body.", 400);
  }

  const data = parsed.data;
  const normalizedTitle = normalizeTitle(data.title);
  let duplicateDay: { gte: Date; lt: Date } | undefined;

  if (data.eventDate) {
    // Stored timestamps are UTC; this range represents the same calendar day in Dhaka.
    const dhakaDate = new Date(data.eventDate.getTime() + 6 * 60 * 60 * 1000);
    const start = new Date(Date.UTC(dhakaDate.getUTCFullYear(), dhakaDate.getUTCMonth(), dhakaDate.getUTCDate()) - 6 * 60 * 60 * 1000);
    duplicateDay = { gte: start, lt: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
  }

  try {
    const duplicate = duplicateDay
      ? await prisma.competition.findFirst({
          where: { normalizedTitle, eventDate: duplicateDay },
          select: { id: true },
        })
      : null;

    if (duplicate) {
      return errorResponse("DUPLICATE_COMPETITION", "A competition with this title and event date already exists.", 409);
    }

    const competition = await prisma.competition.create({
      data: {
        ...data,
        normalizedTitle,
        createdById: sessionUser.id,
        status: "PENDING",
      },
    });

    return Response.json({ data: competition }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return errorResponse("INVALID_CREATOR", "The specified creator does not exist.", 400);
    }

    return errorResponse("INTERNAL_ERROR", "Unable to create competition.", 500);
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = listQuerySchema.safeParse({
    cursor: url.searchParams.get("cursor") ?? undefined,
    limit: url.searchParams.get("limit") ?? undefined,
    division: url.searchParams.get("division") ?? undefined,
    category: url.searchParams.get("category") ?? undefined,
    gradeLevel: url.searchParams.get("gradeLevel") ?? undefined,
    mode: url.searchParams.get("mode") ?? undefined,
  });

  if (!parsed.success) {
    return errorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid query parameters.", 400);
  }

  const { cursor, limit, division, category, gradeLevel, mode } = parsed.data;

  try {
    let cursorPosition: { registrationDeadline: Date; id: string } | undefined;

    if (cursor) {
      const cursorCompetition = await prisma.competition.findFirst({
        where: { id: cursor, status: "APPROVED" },
        select: { id: true, registrationDeadline: true },
      });

      if (!cursorCompetition) {
        return errorResponse("INVALID_CURSOR", "Cursor does not reference an approved competition.", 400);
      }

      cursorPosition = cursorCompetition;
    }

    const competitions = await prisma.competition.findMany({
      where: {
        status: "APPROVED",
        ...(division ? { division } : {}),
        ...(category ? { category } : {}),
        ...(gradeLevel ? { gradeLevel } : {}),
        ...(mode ? { mode } : {}),
        ...(cursorPosition
          ? {
              OR: [
                { registrationDeadline: { gt: cursorPosition.registrationDeadline } },
                {
                  registrationDeadline: cursorPosition.registrationDeadline,
                  id: { gt: cursorPosition.id },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ registrationDeadline: "asc" }, { id: "asc" }],
      take: limit + 1,
    });

    const hasMore = competitions.length > limit;
    const data = hasMore ? competitions.slice(0, limit) : competitions;

    return Response.json({
      data,
      nextCursor: hasMore ? data[data.length - 1]?.id ?? null : null,
    });
  } catch {
    return errorResponse("INTERNAL_ERROR", "Unable to fetch competitions.", 500);
  }
}