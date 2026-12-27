import { z } from "zod";

const DHAKA_OFFSET = "+06:00";
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL_DATE_TIME = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?)$/;
const ZONED_DATE_TIME = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?)(Z|[+-]\d{2}:?\d{2})$/i;

function isValidDatePart(value: string): boolean {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

/** Parse date/date-time input as Asia/Dhaka unless it includes an explicit zone. */
export function parseDhakaDate(value: string): Date | null {
  const localDateTime = LOCAL_DATE_TIME.exec(value);
  const zonedDateTime = ZONED_DATE_TIME.exec(value);
  let normalized: string;

  if (DATE_ONLY.test(value) && isValidDatePart(value)) {
    normalized = `${value}T00:00:00${DHAKA_OFFSET}`;
  } else if (localDateTime && isValidDatePart(localDateTime[1])) {
    normalized = `${value}${DHAKA_OFFSET}`;
  } else if (zonedDateTime && isValidDatePart(zonedDateTime[1])) {
    normalized = value;
  } else {
    return null;
  }

  const date = new Date(normalized);

  return Number.isNaN(date.getTime()) ? null : date;
}

export function normalizeTitle(title: string): string {
  return title.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}

const dhakaDateSchema = z.string().trim().min(1).transform((value, context) => {
  const date = parseDhakaDate(value);

  if (!date) {
    context.addIssue({ code: "custom", message: "Enter a valid date or date-time." });
    return z.NEVER;
  }

  return date;
});

const optionalUrlSchema = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().url().optional(),
);

export const createCompetitionSchema = z.object({
  title: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(100),
  division: z.string().trim().min(1).max(100),
  district: z.string().trim().max(100).nullable().optional(),
  gradeLevel: z.string().trim().max(100).nullable().optional(),
  mode: z.enum(["ONLINE", "OFFLINE", "HYBRID"]),
  registrationFee: z.coerce.number().finite().nonnegative().default(0),
  registrationDeadline: dhakaDateSchema,
  eventDate: dhakaDateSchema.nullable().optional(),
  registrationUrl: optionalUrlSchema,
  sourceUrl: optionalUrlSchema,
  posterUrl: optionalUrlSchema,
  // The Competition model requires an owner; replace this with the authenticated
  // session's user ID when authentication is introduced.
  createdById: z.string().trim().min(1),
});