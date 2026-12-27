import { getSessionUser } from "@/lib/auth";

function errorResponse(code: string, message: string, status: number) {
  return Response.json({ error: { code, message } }, { status });
}

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return errorResponse("UNAUTHENTICATED", "Authentication is required.", 401);
    }
    return Response.json({ data: { user } });
  } catch {
    return errorResponse("INTERNAL_ERROR", "Unable to read the current session.", 500);
  }
}
