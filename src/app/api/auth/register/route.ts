import { Prisma } from "@prisma/client";
import { assertAuthConfigured, hashPassword, createSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { registerSchema } from "@/modules/auth/schema";

function errorResponse(code: string, message: string, status: number) {
  return Response.json({ error: { code, message } }, { status });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid registration details.", 400);
  }

  try {
    assertAuthConfigured();
    const user = await prisma.user.create({
      data: {
        email: parsed.data.email,
        name: parsed.data.name,
        passwordHash: await hashPassword(parsed.data.password),
      },
      select: { id: true, email: true, name: true, role: true },
    });
    await createSessionCookie(user.id);
    return Response.json({ data: { user } }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return errorResponse("EMAIL_ALREADY_REGISTERED", "An account with this email already exists.", 409);
    }
    if (error instanceof Error && error.message.startsWith("AUTH_SECRET")) {
      return errorResponse("AUTH_NOT_CONFIGURED", "Authentication is not configured on this server.", 500);
    }
    return errorResponse("INTERNAL_ERROR", "Unable to register account.", 500);
  }
}
