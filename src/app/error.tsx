"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-5 py-24">
      <h1 className="text-4xl">That did not work</h1>
      <p className="mt-3 text-soft">Something failed on our side. Anything you saved before this is safe.</p>
      <button onClick={reset} className="btn mt-8">Try again</button>
    </main>
  );
}
