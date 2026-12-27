import { z } from "zod";
import { dispatchDueReminders } from "@/modules/reminders/dispatch";

const authorizationSchema = z.string().regex(/^Bearer .+$/);

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = authorizationSchema.safeParse(request.headers.get("authorization") ?? "");

  if (!secret || !authorization.success || authorization.data !== `Bearer ${secret}`) {
    return Response.json(
      { error: { code: "UNAUTHORIZED", message: "Invalid cron secret." } },
      { status: 401 },
    );
  }

  try {
    const summary = await dispatchDueReminders();
    return Response.json(summary);
  } catch (error) {
    console.error(JSON.stringify({
      event: "reminder.dispatch.batch_failed",
      error: error instanceof Error ? error.message : "Unknown dispatch error",
    }));
    return Response.json(
      { error: { code: "INTERNAL_ERROR", message: "Unable to dispatch due reminders." } },
      { status: 500 },
    );
  }
}
