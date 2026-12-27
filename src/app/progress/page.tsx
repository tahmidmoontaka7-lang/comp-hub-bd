import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const moduleChecklist = [
  { name: "প্রতিযোগিতার তালিকা ও জমা", detail: "প্রতিযোগিতা দেখা ও জমা দেওয়ার API", status: "DONE" },
  { name: "মডারেশন ও অনুমোদন", detail: "অনুমোদন, প্রত্যাখ্যান এবং অডিট লগ", status: "IN_PROGRESS" },
  { name: "রিমাইন্ডার ও নোটিফিকেশন", detail: "ইমেইল, পুশ ও টেলিগ্রাম সতর্কতা", status: "NEXT" },
] as const;

const statusLabels = {
  DONE: "সম্পন্ন",
  IN_PROGRESS: "চলমান",
  NEXT: "পরবর্তী",
} as const;

const statusStyles = {
  DONE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  IN_PROGRESS: "bg-amber-50 text-amber-800 ring-amber-200",
  NEXT: "bg-slate-100 text-slate-600 ring-slate-200",
} as const;

const dateFormatter = new Intl.DateTimeFormat("bn-BD", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Dhaka",
});

export default async function ProgressPage() {
  const [pendingCount, approvedCount, reminderCount, latestCompetitions] = await Promise.all([
    prisma.competition.count({ where: { status: "PENDING" } }),
    prisma.competition.count({ where: { status: "APPROVED" } }),
    prisma.reminder.count(),
    prisma.competition.findMany({
      where: { status: "APPROVED" },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 5,
      select: {
        id: true,
        title: true,
        category: true,
        division: true,
        registrationDeadline: true,
      },
    }),
  ]);

  const stats = [
    { label: "অনুমোদনের অপেক্ষায়", count: pendingCount, icon: "◷", accent: "text-amber-700", surface: "bg-amber-50" },
    { label: "অনুমোদিত প্রতিযোগিতা", count: approvedCount, icon: "✓", accent: "text-emerald-700", surface: "bg-emerald-50" },
    { label: "সক্রিয় রিমাইন্ডার", count: reminderCount, icon: "◉", accent: "text-indigo-700", surface: "bg-indigo-50" },
  ];

  return (
    <main className="min-h-screen bg-[#f6f8f7] px-4 py-8 text-slate-900 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 overflow-hidden rounded-3xl bg-emerald-950 px-6 py-8 text-white shadow-sm sm:px-10 sm:py-10">
          <p className="mb-3 text-sm font-semibold tracking-wide text-emerald-200">কম্প-হাব বাংলাদেশ</p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">প্ল্যাটফর্মের অগ্রগতি</h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-emerald-100 sm:text-base">
            শিক্ষার্থীদের জন্য প্রতিযোগিতা, অনুমোদন এবং রিমাইন্ডার সেবার সর্বশেষ অবস্থা এক জায়গায় দেখুন।
          </p>
          <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-emerald-700 bg-emerald-900/70 px-3 py-1.5 text-xs font-medium text-emerald-100">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-300" />
            লাইভ ডেটা · সর্বশেষ অনুরোধে হালনাগাদ
          </div>
        </header>

        <section aria-label="লাইভ পরিসংখ্যান" className="mb-8 grid gap-4 sm:grid-cols-3">
          {stats.map((stat) => (
            <article key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className={`mb-5 flex h-10 w-10 items-center justify-center rounded-xl text-xl font-bold ${stat.surface} ${stat.accent}`} aria-hidden="true">
                {stat.icon}
              </div>
              <p className="text-sm font-medium text-slate-600">{stat.label}</p>
              <p className="mt-2 text-3xl font-bold tabular-nums tracking-tight">{stat.count.toLocaleString("bn-BD")}</p>
            </article>
          ))}
        </section>

        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
          <section aria-labelledby="checklist-heading" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">নির্মাণের রোডম্যাপ</p>
              <h2 id="checklist-heading" className="mt-1 text-xl font-bold">মডিউল চেকলিস্ট</h2>
            </div>
            <ol className="space-y-3">
              {moduleChecklist.map((module, index) => (
                <li key={module.name} className="flex items-start gap-3 rounded-xl border border-slate-100 p-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-600">
                    {(index + 1).toLocaleString("bn-BD")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold">{module.name}</h3>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusStyles[module.status]}`}>
                        {statusLabels[module.status]}
                      </span>
                    </div>
                    <p className="mt-1 text-sm leading-6 text-slate-500">{module.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="latest-heading" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">শিক্ষার্থীদের জন্য</p>
              <h2 id="latest-heading" className="mt-1 text-xl font-bold">সর্বশেষ অনুমোদিত প্রতিযোগিতা</h2>
            </div>
            {latestCompetitions.length > 0 ? (
              <ul className="divide-y divide-slate-100">
                {latestCompetitions.map((competition) => (
                  <li key={competition.id} className="py-4 first:pt-0 last:pb-0">
                    <h3 className="font-semibold leading-6">{competition.title}</h3>
                    <p className="mt-1 text-sm text-slate-500">
                      {competition.category} <span aria-hidden="true">·</span> {competition.division}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      নিবন্ধনের শেষ সময়: {dateFormatter.format(competition.registrationDeadline)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
                এখনো কোনো প্রতিযোগিতা অনুমোদিত হয়নি।
              </div>
            )}
          </section>
        </div>

        <footer className="mt-8 text-center text-xs text-slate-500">
          প্রতিযোগিতার তথ্য নিয়মিত যাচাই করুন এবং নিবন্ধনের শেষ সময় খেয়াল রাখুন।
        </footer>
      </div>
    </main>
  );
}
