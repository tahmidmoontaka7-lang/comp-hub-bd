import { assertAuthConfigured, createSessionCookie, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/modules/auth/schema";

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

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid login details.", 400);
  }

  try {
    assertAuthConfigured();
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true, email: true, name: true, role: true, passwordHash: true },
    });

    if (!user?.passwordHash || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
      return errorResponse("INVALID_CREDENTIALS", "Email or password is incorrect.", 401);
    }

    await createSessionCookie(user.id);
    const safeUser = { id: user.id, email: user.email, name: user.name, role: user.role };
    return Response.json({ data: { user: safeUser } });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("AUTH_SECRET")) {
      return errorResponse("AUTH_NOT_CONFIGURED", "Authentication is not configured on this server.", 500);
    }
    return errorResponse("INTERNAL_ERROR", "Unable to log in.", 500);
  }
}
