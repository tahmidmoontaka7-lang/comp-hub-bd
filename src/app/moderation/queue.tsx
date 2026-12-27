"use client";

import Link from "next/link";
import { useState } from "react";

type PendingCompetition = {
  id: string;
  title: string;
  category: string;
  division: string;
  district: string | null;
  gradeLevel: string | null;
  mode: "ONLINE" | "OFFLINE" | "HYBRID";
  registrationDeadline: string;
  eventDate: string | null;
  registrationUrl: string | null;
  sourceUrl: string | null;
  createdAt: string;
  createdBy: { name: string | null; email: string };
};

type Props = { initialCompetitions: PendingCompetition[] };
type QueueError = { error?: { message?: string } };

const modeLabels: Record<PendingCompetition["mode"], string> = {
  ONLINE: "অনলাইন",
  OFFLINE: "সশরীরে",
  HYBRID: "হাইব্রিড",
};
const dhakaDate = new Intl.DateTimeFormat("bn-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export function ModerationQueue({ initialCompetitions }: Props) {
  const [competitions, setCompetitions] = useState(initialCompetitions);
  const [actorId, setActorId] = useState("");
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function moderate(competitionId: string, action: "APPROVE" | "REJECT") {
    if (!actorId.trim()) {
      setMessage({ type: "error", text: "অনুমোদন বা প্রত্যাখ্যানের আগে আপনার Moderator/Admin User ID দিন।" });
      return;
    }

    setBusyId(competitionId);
    setMessage(null);
    try {
      const response = await fetch(`/api/moderation/competitions/${encodeURIComponent(competitionId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actorId: actorId.trim(),
          action,
          ...(reasons[competitionId]?.trim() ? { reason: reasons[competitionId].trim() } : {}),
        }),
      });
      const result = (await response.json()) as QueueError;

      if (!response.ok) {
        setMessage({ type: "error", text: result.error?.message ?? "পরিবর্তন সংরক্ষণ করা যায়নি।" });
        return;
      }

      setCompetitions((items) => items.filter((item) => item.id !== competitionId));
      setMessage({
        type: "success",
        text: action === "APPROVE" ? "প্রতিযোগিতাটি অনুমোদিত হয়েছে।" : "প্রতিযোগিতাটি প্রত্যাখ্যান করা হয়েছে।",
      });
    } catch {
      setMessage({ type: "error", text: "সার্ভারের সঙ্গে যোগাযোগ করা যায়নি। আবার চেষ্টা করুন।" });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="min-h-screen bg-[#f6f8f7] px-4 py-6 text-slate-900 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3" aria-label="কম্প-হাব হোম">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-700 text-lg font-black text-white">ক</span>
            <span><span className="block text-lg font-extrabold">কম্প-হাব</span><span className="block text-xs text-slate-500">মডারেশন ও ট্রাস্ট</span></span>
          </Link>
          <Link href="/" className="rounded-lg px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">← পাবলিক তালিকা</Link>
        </header>

        <section className="mb-6 rounded-3xl bg-slate-950 px-5 py-7 text-white sm:px-8 sm:py-9">
          <p className="text-sm font-semibold text-emerald-300">কমিউনিটি জমা যাচাই</p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
            <div><h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">মডারেশন কিউ</h1><p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">প্রতিটি প্রতিযোগিতার তথ্য যাচাই করে অনুমোদন বা প্রত্যাখ্যান করুন। সিদ্ধান্তের সঙ্গে অডিট লগ সংরক্ষিত হবে।</p></div>
            <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm font-semibold text-slate-200">অপেক্ষমাণ: {competitions.length.toLocaleString("bn-BD")}</span>
          </div>
        </section>

        <section className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
          <label className="block text-sm font-bold text-amber-950" htmlFor="moderator-id">Moderator/Admin User ID</label>
          <p className="mt-1 text-sm leading-6 text-amber-900">বর্তমান API এই ID-র ব্যবহারকারী Moderator বা Admin কিনা তা যাচাই করে। এটি কেবল এই পৃষ্ঠায় ব্যবহৃত হবে।</p>
          <input id="moderator-id" value={actorId} onChange={(event) => setActorId(event.target.value)} autoComplete="off" className="mt-3 min-h-11 w-full rounded-xl border border-amber-300 bg-white px-3.5 text-sm outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-100 sm:max-w-xl" placeholder="আপনার User ID" />
        </section>

        {message && <div role={message.type === "error" ? "alert" : "status"} aria-live="polite" className={`mb-5 rounded-xl border p-4 text-sm ${message.type === "error" ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}>{message.text}</div>}

        {competitions.length ? (
          <section aria-label="অপেক্ষমাণ প্রতিযোগিতা" className="space-y-4">
            {competitions.map((competition) => (
              <article key={competition.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="mb-3 flex flex-wrap gap-2"><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">যাচাই অপেক্ষমাণ</span><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{modeLabels[competition.mode]}</span></div>
                    <h2 className="text-xl font-extrabold leading-7">{competition.title}</h2>
                    <p className="mt-1 text-sm text-slate-600">{competition.category} · {competition.division}{competition.district ? `, ${competition.district}` : ""}{competition.gradeLevel ? ` · ${competition.gradeLevel}` : ""}</p>
                  </div>
                  <p className="text-xs text-slate-500">জমা: {dhakaDate.format(new Date(competition.createdAt))}</p>
                </div>

                <dl className="mt-5 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
                  <div><dt className="text-xs text-slate-500">নিবন্ধনের শেষ সময় (ঢাকা)</dt><dd className="mt-1 font-semibold">{dhakaDate.format(new Date(competition.registrationDeadline))}</dd></div>
                  <div><dt className="text-xs text-slate-500">ইভেন্টের তারিখ</dt><dd className="mt-1 font-semibold">{competition.eventDate ? dhakaDate.format(new Date(competition.eventDate)) : "উল্লেখ করা হয়নি"}</dd></div>
                  <div><dt className="text-xs text-slate-500">জমাদানকারী</dt><dd className="mt-1 break-all font-semibold">{competition.createdBy.name || competition.createdBy.email}</dd></div>
                  <div className="flex flex-wrap items-center gap-3">{competition.registrationUrl && <a href={competition.registrationUrl} target="_blank" rel="noreferrer" className="font-semibold text-emerald-800 underline underline-offset-2">নিবন্ধন লিংক ↗</a>}{competition.sourceUrl && <a href={competition.sourceUrl} target="_blank" rel="noreferrer" className="font-semibold text-emerald-800 underline underline-offset-2">তথ্যের উৎস ↗</a>}</div>
                </dl>

                <label className="mt-4 block text-sm font-semibold text-slate-700">কারণ / নোট <span className="font-normal text-slate-500">(ঐচ্ছিক; প্রত্যাখ্যান করলে কারণ দেওয়া ভালো)</span>
                  <textarea value={reasons[competition.id] ?? ""} onChange={(event) => setReasons((current) => ({ ...current, [competition.id]: event.target.value }))} maxLength={1000} rows={2} className="mt-1.5 w-full resize-y rounded-xl border border-slate-300 px-3.5 py-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" placeholder="যাচাইয়ের নোট লিখুন" />
                </label>

                <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <button type="button" disabled={busyId === competition.id} onClick={() => moderate(competition.id, "REJECT")} className="min-h-11 rounded-xl border border-rose-300 px-5 font-bold text-rose-700 transition hover:bg-rose-50 disabled:cursor-wait disabled:opacity-60">{busyId === competition.id ? "সংরক্ষণ হচ্ছে…" : "প্রত্যাখ্যান"}</button>
                  <button type="button" disabled={busyId === competition.id} onClick={() => moderate(competition.id, "APPROVE")} className="min-h-11 rounded-xl bg-emerald-700 px-5 font-bold text-white transition hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60">{busyId === competition.id ? "সংরক্ষণ হচ্ছে…" : "অনুমোদন করুন"}</button>
                </div>
              </article>
            ))}
          </section>
        ) : (
          <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center">
            <span className="text-3xl" aria-hidden="true">✓</span><h2 className="mt-3 text-lg font-bold">সব জমা যাচাই করা হয়েছে</h2><p className="mt-1 text-sm text-slate-500">এই মুহূর্তে কোনো প্রতিযোগিতা অপেক্ষমাণ নেই।</p>
          </section>
        )}
      </div>
    </main>
  );
}
