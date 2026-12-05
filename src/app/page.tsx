import { PRACTICE_ARRAY, PRACTICE_TARGET } from "@/core/concept";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center gap-6 px-4 py-12">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-400">
          Teach, Don&apos;t Tell
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-white">
          The AI Learning Companion
        </h1>
        <p className="text-sm text-slate-300">
          Binary Search Socratic Tutor — Deployment &amp; core state machine ready.
        </p>
      </header>
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <h2 className="text-sm font-semibold text-slate-200">Practice Problem</h2>
        <p className="mt-2 font-mono text-sm text-indigo-300">
          Array: [{PRACTICE_ARRAY.join(", ")}] | Target: {PRACTICE_TARGET}
        </p>
      </section>
    </main>
  );
}
