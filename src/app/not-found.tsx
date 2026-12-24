import { Logo } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-5 py-24">
      <div className="mb-8"><Logo /></div>
      <h1 className="text-4xl">Nothing here</h1>
      <p className="mt-3 text-soft">This page does not exist, or your account cannot open it.</p>
      <a href="/" className="btn mt-8">Go to the start</a>
    </main>
  );
}
