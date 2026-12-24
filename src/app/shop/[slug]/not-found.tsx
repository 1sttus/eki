import { Logo } from "@/components/ui";
import { env } from "@/lib/env";
import { urlFor } from "@/lib/hosts";

export default function NoShop() {
  return (
    <main className="mx-auto max-w-xl px-5 py-24">
      <div className="mb-8"><Logo href={urlFor(env.baseDomain, null)} /></div>
      <h1 className="text-4xl">No open shop here</h1>
      <p className="mt-3 text-lg text-soft">Check the address, or ask the seller if they have moved.</p>
      <a className="btn mt-8" href={urlFor(env.baseDomain, null)}>Go to EKI</a>
    </main>
  );
}
