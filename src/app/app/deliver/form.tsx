import { Area, Choose, Form, Input, Tick } from "@/components/form";
import { saveDelivering } from "@/modules/delivery/actions";
import { vehicles } from "@/modules/delivery/words";

type Details = { name: string; phone: string; vehicle?: string; plate?: string; region?: string; areas?: string; about?: string };
export function DeliverForm({ initial, policies, known }: { initial: Details; policies: string; known?: boolean }) {
  return (
    <Form action={saveDelivering} button={known ? "Save" : "Send to èki"} busy="Saving">
      <Input label="Your full name" name="name" autoComplete="name" maxLength={80} initial={initial.name} hint="As customers should see it when you arrive." />
      <Input label="Phone number" name="phone" type="tel" autoComplete="tel" maxLength={20} initial={initial.phone} hint="A shop or customer sees it only after you accept their delivery." />
      <Choose label="How do you deliver?" name="vehicle" initial={initial.vehicle} options={[["", "Choose one"], ...Object.entries(vehicles)]} />
      <Input label="Number plate" name="plate" maxLength={15} initial={initial.plate} hint="Leave this empty if you ride a bicycle or walk." />
      <Input label="Your state" name="region" autoComplete="address-level1" maxLength={60} initial={initial.region} />
      <Area label="Areas you deliver to" name="areas" rows={2} maxLength={200} initial={initial.areas} hint="Like: Ikeja, Yaba and Surulere." />
      <Area label="Anything shops should know (optional)" name="about" rows={2} maxLength={300} initial={initial.about} hint="Like: I have a cold box, or I work evenings only." />
      {!known && <Tick name="agree" initial={false}>I accept the <a className="link" href={policies} target="_blank">èki policies</a>. I will not hand over goods that are not paid for.</Tick>}
    </Form>
  );
}
