import type { Channel, ReminderWindowType } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const DISPATCH_BATCH_LIMIT = 200;
const DISPATCH_CONCURRENCY = 10;

export type ReminderDispatchMessage = {
  id: string;
  idempotencyKey: string;
  channel: Channel;
  windowType: ReminderWindowType;
  scheduledAt: Date;
  user: { id: string; email: string; name: string | null };
  competition: { id: string; title: string; registrationDeadline: Date };
};

export interface ReminderChannelSender {
  readonly channel: Channel;
  send(reminder: ReminderDispatchMessage): Promise<void>;
}

/** Safe placeholder adapter. Replace per channel with a provider sender as needed. */
export class StructuredLogReminderSender implements ReminderChannelSender {
  constructor(public readonly channel: Channel) {}

  async send(reminder: ReminderDispatchMessage): Promise<void> {
    console.info(JSON.stringify({
      event: "reminder.dispatch.default_adapter",
      channel: this.channel,
      reminderId: reminder.id,
      idempotencyKey: reminder.idempotencyKey,
      userId: reminder.user.id,
      competitionId: reminder.competition.id,
      windowType: reminder.windowType,
      scheduledAt: reminder.scheduledAt.toISOString(),
      adapter: "structured-log",
    }));
  }
}

export function createDefaultReminderSenders(): ReadonlyMap<Channel, ReminderChannelSender> {
  return new Map<Channel, ReminderChannelSender>([
    ["PUSH", new StructuredLogReminderSender("PUSH")],
    ["EMAIL", new StructuredLogReminderSender("EMAIL")],
    ["TELEGRAM", new StructuredLogReminderSender("TELEGRAM")],
  ]);
}

export type ReminderDispatchSummary = { processed: number; sent: number; failed: number };

async function dispatchOne(
  reminder: ReminderDispatchMessage,
  senders: ReadonlyMap<Channel, ReminderChannelSender>,
): Promise<"sent" | "failed" | "skipped"> {
  // Atomically claim the row before invoking an external provider. Only one overlapping
  // worker can transition a pending reminder and send it.
  const claim = await prisma.reminder.updateMany({
    where: { id: reminder.id, status: "PENDING" },
    data: { status: "SENT" },
  });
  if (claim.count !== 1) return "skipped";

  try {
    const sender = senders.get(reminder.channel);
    if (!sender) throw new Error(`No sender configured for ${reminder.channel}.`);
    await sender.send(reminder);
    return "sent";
  } catch (error) {
    console.error(JSON.stringify({
      event: "reminder.dispatch.failed",
      reminderId: reminder.id,
      idempotencyKey: reminder.idempotencyKey,
      channel: reminder.channel,
      error: error instanceof Error ? error.message : "Unknown sender error",
    }));
    await prisma.reminder.updateMany({
      where: { id: reminder.id, status: "SENT" },
      data: { status: "FAILED" },
    });
    return "failed";
  }
}

/** Process at most 200 due records, with bounded provider concurrency. */
export async function dispatchDueReminders(
  options: {
    now?: Date;
    senders?: ReadonlyMap<Channel, ReminderChannelSender>;
  } = {},
): Promise<ReminderDispatchSummary> {
  const now = options.now ?? new Date();
  const senders = options.senders ?? createDefaultReminderSenders();
  const dueReminders = await prisma.reminder.findMany({
    where: { status: "PENDING", scheduledAt: { lte: now } },
    orderBy: [{ scheduledAt: "asc" }, { id: "asc" }],
    take: DISPATCH_BATCH_LIMIT,
    select: {
      id: true,
      idempotencyKey: true,
      channel: true,
      windowType: true,
      scheduledAt: true,
      user: { select: { id: true, email: true, name: true } },
      competition: { select: { id: true, title: true, registrationDeadline: true } },
    },
  });

  let sent = 0;
  let failed = 0;
  for (let index = 0; index < dueReminders.length; index += DISPATCH_CONCURRENCY) {
    const chunk = dueReminders.slice(index, index + DISPATCH_CONCURRENCY);
    const results = await Promise.all(chunk.map((reminder) => dispatchOne(reminder, senders)));
    sent += results.filter((result) => result === "sent").length;
    failed += results.filter((result) => result === "failed").length;
  }

  return { processed: dueReminders.length, sent, failed };
}
