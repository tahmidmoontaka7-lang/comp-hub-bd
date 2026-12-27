"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";

type AuthResponse = { error?: { message?: string } };

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [registering, setRegistering] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    const values = new FormData(event.currentTarget);
    const name = String(values.get("name") ?? "").trim();
    const payload = {
      email: String(values.get("email") ?? "").trim(),
      password: String(values.get("password") ?? ""),
      ...(registering && name ? { name } : {}),
    };

    try {
      const response = await fetch(registering ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as AuthResponse;
      if (!response.ok) {
        setMessage({ type: "error", text: result.error?.message ?? "অনুরোধটি সম্পন্ন করা যায়নি।" });
        return;
      }

      setMessage({ type: "success", text: registering ? "অ্যাকাউন্ট তৈরি হয়েছে।" : "সফলভাবে লগইন হয়েছে।" });
      const requestedNext = searchParams.get("next");
      let nextPath = "/submit";
      if (requestedNext) {
        try {
          const target = new URL(requestedNext, window.location.origin);
          if (target.origin === window.location.origin) nextPath = `${target.pathname}${target.search}${target.hash}`;
        } catch {
          // Keep the safe default destination for malformed redirect values.
        }
      }
      router.replace(nextPath);
      router.refresh();
    } catch {
      setMessage({ type: "error", text: "সার্ভারের সঙ্গে যোগাযোগ করা যায়নি। আবার চেষ্টা করুন।" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      {registering && <label className="block text-sm font-semibold text-slate-700">নাম
        <input name="name" autoComplete="name" maxLength={100} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 px-3.5 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" placeholder="আপনার নাম" />
      </label>}
      <label className="block text-sm font-semibold text-slate-700">ইমেইল
        <input name="email" type="email" autoComplete="email" required maxLength={254} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 px-3.5 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" placeholder="name@example.com" />
      </label>
      <label className="block text-sm font-semibold text-slate-700">পাসওয়ার্ড
        <input name="password" type="password" autoComplete={registering ? "new-password" : "current-password"} required minLength={8} maxLength={128} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 px-3.5 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" placeholder="কমপক্ষে ৮ অক্ষর" />
      </label>

      {message && <div role={message.type === "error" ? "alert" : "status"} aria-live="polite" className={`rounded-xl border p-3 text-sm ${message.type === "error" ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}>{message.text}</div>}

      <button type="submit" disabled={busy} className="min-h-12 w-full rounded-xl bg-emerald-700 px-5 font-bold text-white transition hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60">{busy ? "অপেক্ষা করুন…" : registering ? "অ্যাকাউন্ট তৈরি করুন" : "লগইন করুন"}</button>
      <p className="text-center text-sm text-slate-600">{registering ? "আগে থেকেই অ্যাকাউন্ট আছে?" : "নতুন এখানে?"}{" "}<button type="button" onClick={() => { setRegistering((value) => !value); setMessage(null); }} className="font-bold text-emerald-800 underline underline-offset-2">{registering ? "লগইন করুন" : "অ্যাকাউন্ট তৈরি করুন"}</button></p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-[#f6f8f7] px-4 py-8 text-slate-900 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-md">
        <Link href="/" className="mb-7 inline-flex items-center gap-3" aria-label="কম্প-হাব হোম">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-700 text-lg font-black text-white">ক</span>
          <span><span className="block text-lg font-extrabold">কম্প-হাব</span><span className="block text-xs text-slate-500">বাংলাদেশের প্রতিযোগিতা</span></span>
        </Link>
        <section className="mb-5 rounded-3xl bg-emerald-950 px-5 py-7 text-white">
          <p className="text-sm font-semibold text-emerald-200">নিরাপদ অ্যাকাউন্ট</p>
          <h1 className="mt-2 text-3xl font-extrabold">স্বাগতম</h1>
          <p className="mt-2 text-sm leading-6 text-emerald-100">লগইন করে প্রতিযোগিতা জমা দিন এবং রিমাইন্ডার চালু করুন।</p>
        </section>
        <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-white" />}><LoginForm /></Suspense>
      </div>
    </main>
  );
}
