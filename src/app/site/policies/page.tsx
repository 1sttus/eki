import type { Metadata } from "next";
import type { ReactNode } from "react";
import { marketUrl } from "@/lib/shop-url";
import { Market, page } from "../parts";
import { Print } from "./print";

export const metadata: Metadata = { title: "Policies", description: "How buying and selling on èki works, and who answers for what.", alternates: { canonical: marketUrl("/policies") } };

/** Change this whenever the words below change. */
const SINCE = "31 December 2026";

const parts: { id: string; title: string; key?: string; body: ReactNode }[] = [
  { id: "role", title: "What èki is", body: <>
    <p>èki gives small businesses a place to open an online shop, and gives customers one market to find them. Each shop is its own business. When you buy, you buy from the shop, and the agreement is between you and that shop.</p>
    <p>èki does not own, store, inspect or deliver the goods, and does not carry out the services. Shops set their own prices, delivery and returns.</p>
    <p>By creating an account, opening a shop, ordering or delivering through èki, you accept these policies.</p>
  </> },
  { id: "sellers", title: "For shop owners", key: "Get paid before you hand goods over, in person or online.", body: <>
    <ul>
      <li><strong>Goods must be paid for before they are handed to the customer.</strong> This is the same at your counter, at the customer&apos;s door, and for orders sent out through a rider or courier.</li>
      <li>See the money yourself. Check your own bank account or payment app. A screenshot, a text message or a promise is not proof of payment.</li>
      <li>On pay on delivery, let the customer look at the goods, take the payment, then hand them over. Tell your rider not to release goods until you have confirmed the money.</li>
      <li>If you choose to give credit or hand goods over unpaid, you do so at your own risk.</li>
      <li>Describe goods and services truthfully. Use pictures of what you really sell, say what is wrong with used or damaged goods, and keep your prices and stock up to date.</li>
      <li>Let customers check goods before they pay when you meet them. Do not refuse a reasonable look.</li>
      <li>Say clearly how you deliver and how returns work, and keep to it.</li>
      <li>Use customers&apos; names, numbers and addresses only for their orders, or for messages they agreed to.</li>
    </ul>
  </> },
  { id: "customers", title: "For customers", key: "Check the goods before you pay.", body: <>
    <ul>
      <li><strong>Inspect goods before you make payment</strong> whenever you collect them, buy in person or pay on delivery. Look at the size, colour, number and condition, and test what can be tested. If something is wrong, do not pay and do not take the goods.</li>
      <li>If you pay online or by transfer before you see the goods, read the description, look at every picture and ask the shop your questions first. Then inspect the goods as soon as they arrive, before the rider leaves if you can.</li>
      <li>Tell the shop at once if something is missing, broken or not as described. Send pictures through your order page or the shop&apos;s contact details.</li>
      <li>Pay only in a way your èki order page shows, and only to the account named there. Be careful when anyone asks you to pay somewhere else.</li>
      <li>Never share your password, card PIN or a code sent to your phone. Nobody from èki will ask for them.</li>
      <li>Give a correct name, phone number and address, and be reachable on the day.</li>
    </ul>
  </> },
  { id: "services", title: "Services and bookings", body: <>
    <p>Agree what will be done, where and for how much before the work starts. Look at the result before you pay the balance. For home visits, both sides should confirm who is coming and when.</p>
    <p>If you cannot make a booking, cancel or move it on your booking page as early as you can.</p>
  </> },
  { id: "delivery", title: "Delivery", body: <>
    <ul>
      <li>The order page says who books the rider: the shop or the customer. Whoever books the rider agrees the fee and is responsible for choosing them.</li>
      <li>A rider should check the package against the order when collecting it, and must not release unpaid goods until the shop confirms the payment.</li>
      <li>Customers should check a rider&apos;s name against the order page before handing over money or taking goods.</li>
      <li>People who <a className="link" href="/deliver">deliver with èki</a> give their name, phone number and vehicle, and èki looks at them before anyone can choose them. They are independent. They are not employed by èki.</li>
      <li>Whoever books a delivery on èki pays the person directly. èki does not hold that money.</li>
      <li>A delivery person must not hand over goods that are not paid for. They cannot mark an order as delivered until the shop has confirmed the payment.</li>
      <li>A delivery person sees a customer&apos;s name, phone number and address only after accepting the delivery, and only until it is done. They may use them for that delivery and nothing else.</li>
    </ul>
  </> },
  { id: "refunds", title: "Returns and refunds", body: <>
    <p>Ask the shop first. You can ask for a refund on your order page, and the shop&apos;s own returns policy is shown there and at checkout. The shop pays the refund, because the shop received the money.</p>
    <p>When you pay by transfer, on delivery or in person, the money goes straight to the shop and never passes through èki, so èki cannot send it back.</p>
  </> },
  { id: "fraud", title: "Fraud, and what èki does not answer for", key: "èki is not liable for fraud that happens outside èki.", body: <>
    <p>èki is not liable for fraudulent activity, loss or damage that happens outside its control. That includes:</p>
    <ul>
      <li>payments sent to an account, person or link that the èki order page does not show</li>
      <li>deals agreed or paid for outside èki, such as in WhatsApp, by phone, on social media or in person, even if you first met the shop on èki</li>
      <li>goods handed over before they were paid for, and goods paid for in person without being checked</li>
      <li>fake payment alerts, and passwords or codes that someone gave away</li>
      <li>what a shop, customer, rider, bank or courier does or fails to do</li>
    </ul>
    <p>If you are cheated, contact your bank and the police straight away, and keep your order page, receipt and messages. èki can suspend shops and accounts that cheat, and will share records with the authorities where the law requires it.</p>
  </> },
  { id: "banned", title: "What may not be sold", body: <>
    <p>Anything illegal in Nigeria or where it is delivered. That includes stolen or counterfeit goods, illegal drugs, weapons and ammunition, fake documents, expired or unregistered food and medicine, protected wildlife, and sexual services. Do not list anything that needs a licence you do not hold.</p>
  </> },
  { id: "accounts", title: "Accounts, shops and the market", body: <>
    <p>Keep your account details correct and your password to yourself. You answer for what is done with your account, and shop owners answer for the people they add to their team.</p>
    <p>A shop appears on the èki market only after èki approves it and its subscription is paid. èki may refuse, hide or suspend a shop or an account that breaks these policies, misleads people or puts others at risk.</p>
  </> },
  { id: "privacy", title: "Your personal details", body: <>
    <p>èki keeps your name, email, phone number, the addresses you give, and your orders and messages, so that orders can be placed, delivered and followed. The shop you order from sees what it needs for your order. So does a rider who is named on it.</p>
    <p>Other companies run parts of èki for us: sign-in by Clerk, the database by Supabase and hosting by Vercel. èki never stores card numbers. èki does not sell your details.</p>
    <p>You can ask to see, correct or remove what is kept about you. Some records of sales have to be kept for as long as the law requires.</p>
  </> },
  { id: "law", title: "Your rights, and changes to this page", body: <>
    <p>Nothing here takes away a right that the law gives you, including your rights under Nigerian consumer protection law. These policies follow the laws of the Federal Republic of Nigeria.</p>
    <p>When these policies change, the date at the top changes too. Important changes will be shown on èki before they start.</p>
  </> },
];

export default function Policies() {
  return (
    <Market search>
      <main className={`${page} flex-1 pb-16 pt-6 md:pb-28 md:pt-12`}>
        <h1 className="text-[clamp(2.7rem,6.4vw,5.2rem)] !leading-[0.96]">èki policies</h1>
        <p className="mt-4 max-w-2xl text-lg md:text-xl md:leading-snug">How buying and selling on èki works, and who answers for what. In force since {SINCE}.</p>
        <ul className="mt-8 grid gap-3 md:mt-12 md:grid-cols-3 md:gap-5">
          {parts.filter((p) => p.key).map((p) => <li key={p.id} className="flex flex-col justify-between gap-5 bg-mint p-5 md:p-7"><p className="font-display text-[1.75rem] leading-[1.08] md:text-[2.1rem]">{p.key}</p><p><a href={`#${p.id}`} className="link">{p.title}</a></p></li>)}
        </ul>
        <div className="mt-10 grid gap-x-16 md:mt-16 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <nav aria-label="On this page" className="self-start max-lg:hidden lg:sticky lg:top-24 print:hidden">
            <ul>{parts.map((p) => <li key={p.id}><a href={`#${p.id}`} className="flex min-h-10 items-center leading-tight hover:text-market-deep hover:underline">{p.title}</a></li>)}</ul>
            <Print />
          </nav>
          <div className="max-w-2xl">
            {parts.map((p) => (
              <section key={p.id} id={p.id} aria-labelledby={`${p.id}-title`} className="scroll-mt-24 border-t border-line py-8 first:border-0 first:pt-0 md:py-10 [&_li]:relative [&_li]:pl-5 [&_li]:before:absolute [&_li]:before:left-0 [&_li]:before:top-[0.65em] [&_li]:before:h-1.5 [&_li]:before:w-2.5 [&_li]:before:rounded-full [&_li]:before:bg-market [&_li]:before:content-[''] [&_li]:before:rotate-[43deg] [&_ul]:space-y-3">
                <h2 id={`${p.id}-title`} className="mb-4 text-[clamp(1.9rem,3.4vw,2.6rem)]">{p.title}</h2>
                <div className="space-y-4 text-[17px]">{p.body}</div>
              </section>
            ))}
          </div>
        </div>
      </main>
    </Market>
  );
}
