"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

type ApiError = { error?: { code?: string; message?: string } };

const fieldClassName = "mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";
const labelClassName = "block text-sm font-semibold text-slate-700";

export default function SubmitCompetitionPage() {
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setNotice(null);

    const form = event.currentTarget;
    const values = new FormData(form);
    const optional = (name: string) => {
      const value = String(values.get(name) ?? "").trim();
      return value || undefined;
    };
    const payload = {
      title: String(values.get("title") ?? "").trim(),
      category: String(values.get("category") ?? "").trim(),
      division: String(values.get("division") ?? ""),
      district: optional("district"),
      gradeLevel: optional("gradeLevel"),
      mode: String(values.get("mode") ?? ""),
      registrationFee: Number(values.get("registrationFee") || 0),
      registrationDeadline: String(values.get("registrationDeadline") ?? ""),
      eventDate: optional("eventDate"),
      registrationUrl: optional("registrationUrl"),
      sourceUrl: optional("sourceUrl"),
      posterUrl: optional("posterUrl"),
      createdById: String(values.get("createdById") ?? "").trim(),
    };

    try {
      const response = await fetch("/api/competitions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as ApiError;

      if (response.status === 409) {
        setNotice({ type: "error", message: "এই শিরোনাম ও ইভেন্টের তারিখে একটি প্রতিযোগিতা আগে থেকেই জমা আছে। তথ্য যাচাই করে দেখুন।" });
        return;
      }
      if (!response.ok) {
        setNotice({ type: "error", message: result.error?.message ?? "জমা দেওয়া যায়নি। ফর্মের তথ্য যাচাই করে আবার চেষ্টা করুন।" });
        return;
      }

      setNotice({ type: "success", message: "আপনার প্রতিযোগিতাটি জমা হয়েছে। যাচাই শেষে অনুমোদিত হলে এটি তালিকায় দেখা যাবে।" });
      form.reset();
    } catch {
      setNotice({ type: "error", message: "সার্ভারের সঙ্গে যোগাযোগ করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f6f8f7] px-4 py-6 text-slate-900 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-3xl">
        <header className="mb-7 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3" aria-label="কম্প-হাব হোম">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-700 text-lg font-black text-white">ক</span>
            <span><span className="block text-lg font-extrabold">কম্প-হাব</span><span className="block text-xs text-slate-500">বাংলাদেশের প্রতিযোগিতা</span></span>
          </Link>
          <Link href="/" className="rounded-lg px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">← তালিকায় ফিরুন</Link>
        </header>

        <section className="mb-6 rounded-3xl bg-emerald-950 px-5 py-7 text-white sm:px-8 sm:py-9">
          <p className="text-sm font-semibold text-emerald-200">কমিউনিটি অবদান</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">প্রতিযোগিতা জমা দিন</h1>
          <p className="mt-3 max-w-xl text-sm leading-7 text-emerald-100">শিক্ষার্থীদের কাজে লাগবে এমন প্রতিযোগিতার তথ্য দিন। প্রকাশের আগে প্রতিটি জমা যাচাই করা হবে।</p>
        </section>

        <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <section aria-labelledby="basics-heading">
            <h2 id="basics-heading" className="mb-4 text-lg font-bold">প্রাথমিক তথ্য</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={`${labelClassName} sm:col-span-2`}>প্রতিযোগিতার নাম <span className="text-rose-600">*</span>
                <input name="title" required maxLength={200} className={fieldClassName} placeholder="যেমন: জাতীয় বিজ্ঞান অলিম্পিয়াড ২০২৭" />
              </label>
              <label className={labelClassName}>বিষয় / ক্যাটাগরি <span className="text-rose-600">*</span>
                <input name="category" required maxLength={100} className={fieldClassName} placeholder="যেমন: বিজ্ঞান, গণিত, প্রোগ্রামিং" />
              </label>
              <label className={labelClassName}>বিভাগ <span className="text-rose-600">*</span>
                <select name="division" required className={fieldClassName} defaultValue="">
                  <option value="" disabled>বিভাগ বেছে নিন</option>
                  {["জাতীয়", "ঢাকা", "চট্টগ্রাম", "রাজশাহী", "খুলনা", "বরিশাল", "সিলেট", "রংপুর", "ময়মনসিংহ"].map((division) => <option key={division} value={division}>{division}</option>)}
                </select>
              </label>
              <label className={labelClassName}>জেলা
                <input name="district" maxLength={100} className={fieldClassName} placeholder="ঐচ্ছিক" />
              </label>
              <label className={labelClassName}>উপযুক্ত শ্রেণি
                <input name="gradeLevel" maxLength={100} className={fieldClassName} placeholder="যেমন: ৬ষ্ঠ–১০ম" />
              </label>
              <label className={labelClassName}>আয়োজনের ধরন <span className="text-rose-600">*</span>
                <select name="mode" required className={fieldClassName} defaultValue="">
                  <option value="" disabled>ধরন বেছে নিন</option><option value="ONLINE">অনলাইন</option><option value="OFFLINE">সশরীরে</option><option value="HYBRID">হাইব্রিড</option>
                </select>
              </label>
              <label className={labelClassName}>নিবন্ধন ফি (টাকা)
                <input name="registrationFee" type="number" min="0" step="0.01" defaultValue="0" className={fieldClassName} />
              </label>
            </div>
          </section>

          <section aria-labelledby="dates-heading" className="border-t border-slate-100 pt-6">
            <h2 id="dates-heading" className="mb-1 text-lg font-bold">তারিখ ও নিবন্ধন</h2>
            <p className="mb-4 text-sm text-slate-500">তারিখ-সময় বাংলাদেশ সময় (Asia/Dhaka, UTC+06:00) অনুযায়ী গণনা হবে।</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClassName}>নিবন্ধনের শেষ সময় <span className="text-rose-600">*</span>
                <input name="registrationDeadline" type="datetime-local" required className={fieldClassName} />
                <span className="mt-1 block text-xs font-normal text-slate-500">ফর্মে দেওয়া সময়টিই বাংলাদেশ স্থানীয় সময় হিসেবে নেওয়া হবে।</span>
              </label>
              <label className={labelClassName}>ইভেন্টের তারিখ
                <input name="eventDate" type="datetime-local" className={fieldClassName} />
              </label>
            </div>
          </section>

          <section aria-labelledby="links-heading" className="border-t border-slate-100 pt-6">
            <h2 id="links-heading" className="mb-4 text-lg font-bold">লিংক ও জমাদানকারী</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={`${labelClassName} sm:col-span-2`}>নিবন্ধন লিংক
                <input name="registrationUrl" type="url" className={fieldClassName} placeholder="https://example.com/register" />
              </label>
              <label className={labelClassName}>তথ্যের উৎসের লিংক
                <input name="sourceUrl" type="url" className={fieldClassName} placeholder="https://example.com/details" />
              </label>
              <label className={labelClassName}>পোস্টার লিংক
                <input name="posterUrl" type="url" className={fieldClassName} placeholder="https://example.com/poster.jpg" />
              </label>
              <label className={`${labelClassName} sm:col-span-2`}>আপনার অ্যাকাউন্ট আইডি <span className="text-rose-600">*</span>
                <input name="createdById" required minLength={1} className={fieldClassName} placeholder="আপনার নিবন্ধিত User ID" />
                <span className="mt-1 block text-xs font-normal leading-5 text-slate-500">বর্তমানে জমা সংরক্ষণে বিদ্যমান অ্যাকাউন্টের ID প্রয়োজন। লগইন ব্যবস্থা যুক্ত হলে এটি স্বয়ংক্রিয়ভাবে পূরণ হবে।</span>
              </label>
            </div>
          </section>

          {notice && <div role={notice.type === "error" ? "alert" : "status"} aria-live="polite" className={`rounded-xl border p-4 text-sm leading-6 ${notice.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-rose-200 bg-rose-50 text-rose-800"}`}>{notice.message}</div>}

          <div className="border-t border-slate-100 pt-5">
            <button type="submit" disabled={submitting} className="flex min-h-12 w-full items-center justify-center rounded-xl bg-emerald-700 px-5 font-bold text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-wait disabled:opacity-60 sm:w-auto sm:min-w-52">
              {submitting ? "জমা হচ্ছে…" : "যাচাইয়ের জন্য জমা দিন"}
            </button>
            <p className="mt-3 text-xs leading-5 text-slate-500">জমা দিলে প্রতিযোগিতাটি যাচাইয়ের জন্য অপেক্ষমাণ থাকবে; অনুমোদনের পরেই পাবলিক তালিকায় দেখানো হবে।</p>
          </div>
        </form>
      </div>
    </main>
  );
}
