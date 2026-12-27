"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Competition = {
  id: string;
  title: string;
  category: string;
  division: string;
  district: string | null;
  gradeLevel: string | null;
  mode: "ONLINE" | "OFFLINE" | "HYBRID";
  registrationFee: string | number;
  registrationDeadline: string;
  eventDate: string | null;
  registrationUrl: string | null;
};

type CompetitionResponse = { data: Competition[]; nextCursor: string | null };
type Filters = { division: string; category: string; gradeLevel: string; mode: string };

const emptyFilters: Filters = { division: "", category: "", gradeLevel: "", mode: "" };
const modeLabels: Record<Competition["mode"], string> = {
  ONLINE: "অনলাইন",
  OFFLINE: "সশরীরে",
  HYBRID: "হাইব্রিড",
};
const dateFormatter = new Intl.DateTimeFormat("bn-BD", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Dhaka",
});

function formatFee(value: string | number): string {
  const amount = Number(value);
  return amount === 0 ? "বিনামূল্যে" : `৳${amount.toLocaleString("bn-BD")}`;
}

export default function Home() {
  const [draftFilters, setDraftFilters] = useState<Filters>(emptyFilters);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const loadPage = useCallback(async (activeFilters: Filters, cursor?: string, signal?: AbortSignal) => {
    const params = new URLSearchParams({ limit: "12" });
    for (const [key, value] of Object.entries(activeFilters)) {
      if (value) params.set(key, value);
    }
    if (cursor) params.set("cursor", cursor);

    const response = await fetch(`/api/competitions?${params.toString()}`, { signal });
    const result = (await response.json()) as CompetitionResponse | { error?: { message?: string } };
    if (!response.ok || !("data" in result) || !Array.isArray(result.data)) {
      throw new Error("error" in result ? result.error?.message ?? "প্রতিযোগিতার তালিকা আনা যায়নি।" : "প্রতিযোগিতার তালিকা আনা যায়নি।");
    }
    return result;
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadPage(filters, undefined, controller.signal)
      .then((result) => {
        setCompetitions(result.data);
        setNextCursor(result.nextCursor);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "একটি সমস্যা হয়েছে।");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [filters, loadPage]);

  async function handleLoadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const result = await loadPage(filters, nextCursor);
      setCompetitions((current) => [...current, ...result.data]);
      setNextCursor(result.nextCursor);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "আরও প্রতিযোগিতা আনা যায়নি।");
    } finally {
      setLoadingMore(false);
    }
  }

  function updateDraft(key: keyof Filters, value: string) {
    setDraftFilters((current) => ({ ...current, [key]: value }));
  }

  function applyFilters(nextFilters: Filters) {
    setLoading(true);
    setError("");
    setCompetitions([]);
    setNextCursor(null);
    setFilters({ ...nextFilters });
  }

  return (
    <main className="min-h-screen bg-[#f6f8f7] px-4 py-6 text-slate-900 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3" aria-label="কম্প-হাব হোম">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-700 text-lg font-black text-white">ক</span>
            <span>
              <span className="block text-lg font-extrabold tracking-tight">কম্প-হাব</span>
              <span className="block text-xs text-slate-500">বাংলাদেশের প্রতিযোগিতা</span>
            </span>
          </Link>
          <Link href="/submit" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
            প্রতিযোগিতা জমা দিন <span className="ml-2" aria-hidden="true">＋</span>
          </Link>
        </header>

        <section className="mb-7 rounded-3xl bg-emerald-950 px-5 py-8 text-white sm:px-9 sm:py-10">
          <p className="mb-3 text-sm font-semibold text-emerald-200">তোমার পরের সুযোগ এখানে</p>
          <h1 className="max-w-3xl text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">বাংলাদেশের প্রতিযোগিতা খুঁজে নাও</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-emerald-100 sm:text-base">অলিম্পিয়াড, কুইজ, বিজ্ঞানমেলা ও নানা আয়োজন—নিজের বিভাগ ও শ্রেণি অনুযায়ী বেছে নাও।</p>
        </section>

        <section aria-labelledby="filters-heading" className="mb-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="filters-heading" className="text-lg font-bold">প্রতিযোগিতা খুঁজুন</h2>
              <p className="mt-1 text-sm text-slate-500">আপনার জন্য প্রাসঙ্গিক আয়োজনগুলো ফিল্টার করুন</p>
            </div>
            <button type="button" onClick={() => { setDraftFilters(emptyFilters); applyFilters(emptyFilters); }} className="min-h-10 rounded-lg px-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">ফিল্টার মুছুন</button>
          </div>
          <form onSubmit={(event) => { event.preventDefault(); applyFilters(draftFilters); }} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
            <label className="text-sm font-semibold text-slate-700">বিভাগ
              <select value={draftFilters.division} onChange={(event) => updateDraft("division", event.target.value)} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 font-normal outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100">
                <option value="">সব বিভাগ</option>
                {["ঢাকা", "চট্টগ্রাম", "রাজশাহী", "খুলনা", "বরিশাল", "সিলেট", "রংপুর", "ময়মনসিংহ"].map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label className="text-sm font-semibold text-slate-700">বিষয় / ক্যাটাগরি
              <input value={draftFilters.category} onChange={(event) => updateDraft("category", event.target.value)} placeholder="যেমন: বিজ্ঞান" className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 font-normal outline-none placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" />
            </label>
            <label className="text-sm font-semibold text-slate-700">শ্রেণি
              <input value={draftFilters.gradeLevel} onChange={(event) => updateDraft("gradeLevel", event.target.value)} placeholder="যেমন: ৮ম–১০ম" className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 font-normal outline-none placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" />
            </label>
            <label className="text-sm font-semibold text-slate-700">আয়োজনের ধরন
              <select value={draftFilters.mode} onChange={(event) => updateDraft("mode", event.target.value)} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 font-normal outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100">
                <option value="">সব ধরন</option><option value="ONLINE">অনলাইন</option><option value="OFFLINE">সশরীরে</option><option value="HYBRID">হাইব্রিড</option>
              </select>
            </label>
            <button type="submit" className="min-h-11 self-end rounded-xl bg-slate-900 px-5 font-bold text-white transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900">খুঁজুন</button>
          </form>
        </section>

        <section aria-labelledby="results-heading">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div><p className="text-sm font-semibold text-emerald-700">শুধু যাচাইকৃত আয়োজন</p><h2 id="results-heading" className="mt-1 text-2xl font-extrabold">আসন্ন প্রতিযোগিতা</h2></div>
            {!loading && <span className="text-sm text-slate-500">{competitions.length.toLocaleString("bn-BD")}টি দেখানো হচ্ছে</span>}
          </div>

          {error && <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error} <button type="button" onClick={() => applyFilters(filters)} className="ml-2 font-bold underline">আবার চেষ্টা করুন</button></div>}

          {loading ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="লোড হচ্ছে">
              {Array.from({ length: 6 }, (_, index) => <div key={index} className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white" />)}
            </div>
          ) : competitions.length ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {competitions.map((competition) => (
                <article key={competition.id} className="flex min-h-56 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                  <div className="mb-4 flex flex-wrap gap-2"><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">{competition.category}</span><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{modeLabels[competition.mode]}</span></div>
                  <h3 className="text-lg font-extrabold leading-7">{competition.title}</h3>
                  <p className="mt-2 text-sm text-slate-600">{competition.division}{competition.district ? ` · ${competition.district}` : ""}{competition.gradeLevel ? ` · ${competition.gradeLevel}` : ""}</p>
                  <div className="mt-auto grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm">
                    <div><p className="text-xs text-slate-500">নিবন্ধনের শেষ সময়</p><p className="mt-1 font-semibold">{dateFormatter.format(new Date(competition.registrationDeadline))}</p></div>
                    <div><p className="text-xs text-slate-500">ফি</p><p className="mt-1 font-semibold">{formatFee(competition.registrationFee)}</p></div>
                  </div>
                  {competition.registrationUrl && <a href={competition.registrationUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xl border border-emerald-700 px-4 text-sm font-bold text-emerald-800 transition hover:bg-emerald-50">নিবন্ধন করুন <span className="ml-1" aria-hidden="true">↗</span></a>}
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center">
              <span className="text-3xl" aria-hidden="true">🔎</span><h3 className="mt-3 font-bold">কোনো প্রতিযোগিতা পাওয়া যায়নি</h3><p className="mt-1 text-sm text-slate-500">ফিল্টার পরিবর্তন করে আবার খুঁজে দেখুন।</p>
            </div>
          )}

          {nextCursor && !loading && <div className="mt-7 text-center"><button type="button" onClick={handleLoadMore} disabled={loadingMore} className="min-h-12 min-w-44 rounded-xl border border-slate-300 bg-white px-6 font-bold text-slate-800 shadow-sm transition hover:border-emerald-600 hover:text-emerald-800 disabled:cursor-wait disabled:opacity-60">{loadingMore ? "আনা হচ্ছে…" : "আরও দেখুন"}</button></div>}
        </section>

        <footer className="mt-12 border-t border-slate-200 py-6 text-center text-sm text-slate-500">কোনো আয়োজন তালিকায় নেই? <Link className="font-bold text-emerald-800 underline underline-offset-2" href="/submit">প্রতিযোগিতাটি জমা দিন</Link></footer>
      </div>
    </main>
  );
}
