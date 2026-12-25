"use client";
import { useTyped } from "@/components/typed";
import { suggestSlug } from "@/modules/stores/slug";

/** The seller types a name and sees the address it would get. The name travels to sign-up and on into setting up the shop. */
export function ClaimAddress({ around, signUp }: { around: { before: string; after: string }; signUp: string }) {
  const [name, setName, box] = useTyped();
  return (
    <form action={signUp} className="max-w-xl">
      <label htmlFor="free-shop" className="mb-2 block font-medium">What is your shop called?</label>
      <div className="flex flex-col gap-2 rounded-[1.75rem] bg-white p-1.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-mango sm:flex-row sm:rounded-full">
        <input ref={box} id="free-shop" name="shop" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="organization" placeholder="Mama Tega Fabrics" className="min-h-12 w-full min-w-0 flex-1 rounded-full px-5 text-lg text-ink placeholder:text-soft focus:outline-none" />
        <button className="btn-dark shrink-0">Get my free shop</button>
      </div>
      <p className="mt-3.5 break-words" aria-live="polite">Your address: <strong className="font-display font-semibold text-mango">{around.before}{suggestSlug(name) || "your-shop"}{around.after}</strong></p>
    </form>
  );
}
