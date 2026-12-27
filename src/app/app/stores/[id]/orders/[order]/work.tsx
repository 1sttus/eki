"use client";
import type { DoneAt } from "@/modules/orders/ways";
import { useState } from "react";
import { TimePicker, type Chosen } from "@/app/app/buy/[slug]/times";
import { Act, Composer, deskLook } from "@/modules/orders/talk";
import { attachWork, deliverWork, rebook, shopTimes, writeToCustomer } from "@/modules/stores/service-actions";

/** The shop's side of the conversation: a message, or the finished work. */
export function Reply({ storeId, orderId, customer, mayDeliver, again, shoot, call }: { /** An appointment that is a call. */ call: boolean; storeId: string; orderId: string; customer: string; mayDeliver: boolean; again: boolean; shoot: boolean }) {
  const [delivering, setDelivering] = useState(false);
  const attach = attachWork.bind(null, storeId, orderId);
  if (delivering && mayDeliver)
    return (
      <div className="border-2 border-market p-5">
        <h3 className="mb-3 text-xl">{again ? "Deliver the changes" : "Deliver the work"}</h3>
        <Composer look={deskLook} label="Message (optional)" button="Deliver" link="Link to the files (optional)" hint="Pictures, PDF or ZIP up to 4 MB each. For video and anything bigger, paste a Google Drive, Dropbox or WeTransfer link below. If they have not paid yet, the link stays hidden from them until you confirm the money. To show a sample first, send it as a message." attach={attach} send={async (w) => { const done = await deliverWork(storeId, orderId, w); if (!done.error) setDelivering(false); return done; }} />
        <button type="button" onClick={() => setDelivering(false)} className="link mt-3 py-2">Not yet</button>
      </div>
    );
  return (
    <div className="space-y-4">
      {mayDeliver && <button type="button" onClick={() => setDelivering(true)} className="btn">{again ? "Deliver the changes" : "Deliver the work"}</button>}
      <Composer look={deskLook} label={`Write to ${customer}`} link={call ? "Link to the call (optional)" : undefined} hint={call ? "Paste a Google Meet, Zoom or WhatsApp link below. It shows on their order page." : shoot && mayDeliver ? "Send small copies of the pictures here first, and they can pick the ones they want finished." : "Ask a question, or show how it is going."} button="Send" attach={attach} send={(w) => writeToCustomer(storeId, orderId, w)} />
    </div>
  );
}

export function Rebook({ storeId, orderId, asked, place }: { storeId: string; orderId: string; asked: string; place: DoneAt }) {
  const [chosen, setChosen] = useState<Chosen>(null);
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className="link mt-2 py-2" onClick={() => setOpen(true)}>Move it to another time</button>;
  return (
    <div className="mt-4 border-2 border-line bg-white p-5 [--card-r:0px] [--ink:#06331f] [--line:#dae3dd] [--muted:#4c5b53] [--page:#fff]">
      <p className="mb-3">Agree the new time with your customer first.</p>
      <TimePicker storeId={storeId} asked={asked} place={place} chosen={chosen} onChoose={setChosen} only="times" load={shopTimes} />
      <div className="mt-5 flex flex-wrap items-center gap-4">{chosen && "at" in chosen && <Act look={deskLook} label="Move it" run={async () => { const done = await rebook(storeId, orderId, chosen.at); if (!done.error) setOpen(false); return done; }} />}<button type="button" onClick={() => setOpen(false)} className="link py-2">Leave it as it is</button></div>
    </div>
  );
}
