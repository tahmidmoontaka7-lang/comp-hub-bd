export const instant = false;

import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ModerationQueue } from "./queue";

export default async function ModerationPage() {
  await connection();

  const sessionUser = await getSessionUser();
  if (!sessionUser) redirect("/login?next=%2Fmoderation");
  if (sessionUser.role !== "ADMIN" && sessionUser.role !== "MODERATOR") redirect("/");

  const competitions = await prisma.competition.findMany({
    where: { status: "PENDING" },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      title: true,
      category: true,
      division: true,
      district: true,
      gradeLevel: true,
      mode: true,
      registrationDeadline: true,
      eventDate: true,
      registrationUrl: true,
      sourceUrl: true,
      createdAt: true,
      createdBy: { select: { name: true, email: true } },
    },
  });

  const serializedCompetitions = competitions.map((competition) => ({
    ...competition,
    registrationDeadline: competition.registrationDeadline.toISOString(),
    eventDate: competition.eventDate?.toISOString() ?? null,
    createdAt: competition.createdAt.toISOString(),
  }));

  return <ModerationQueue initialCompetitions={serializedCompetitions} />;
}
