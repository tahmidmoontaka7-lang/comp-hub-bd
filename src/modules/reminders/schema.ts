import { z } from "zod";

export const reminderWindowTypes = ["DAYS_7", "DAY_1", "HOURS_3"] as const;
export const reminderChannels = ["PUSH", "EMAIL", "TELEGRAM"] as const;

export const createReminderSubscriptionSchema = z.object({
  userId: z.string().trim().min(1),
  competitionId: z.string().trim().min(1),
  windows: z.array(z.enum(reminderWindowTypes)).min(1).max(reminderWindowTypes.length)
    .refine((windows) => new Set(windows).size === windows.length, "Reminder windows must not contain duplicates."),
  channel: z.enum(reminderChannels),
});

export type CreateReminderSubscriptionInput = z.infer<typeof createReminderSubscriptionSchema>;
export type ReminderWindow = (typeof reminderWindowTypes)[number];

const reminderOffsetsMs: Record<ReminderWindow, number> = {
  DAYS_7: 7 * 24 * 60 * 60 * 1000,
  DAY_1: 24 * 60 * 60 * 1000,
  HOURS_3: 3 * 60 * 60 * 1000,
};

/** Calculate each scheduled alert as an absolute UTC instant before registration closes. */
export function getReminderSchedule(registrationDeadline: Date, windows: readonly ReminderWindow[], now = new Date()) {
  return windows.flatMap((windowType) => {
    const scheduledAt = new Date(registrationDeadline.getTime() - reminderOffsetsMs[windowType]);
    return scheduledAt.getTime() > now.getTime() ? [{ windowType, scheduledAt }] : [];
  });
}
