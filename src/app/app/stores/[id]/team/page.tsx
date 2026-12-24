import { asStore } from "@/db/client";
import { setMember } from "@/modules/stores/business-actions";
import { roleDoes, roleNames, type Role } from "@/modules/stores/permissions";
import { requireStore } from "@/modules/stores/service";
import { listInvites, listTeam } from "@/modules/stores/team";
import { Choose, Form } from "@/components/form";
import { dateIn, Manage } from "../manage";
import { readStore } from "@/modules/stores/service";
import { InviteForm } from "./invite";

export const metadata = { title: "Team" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { person } = await requireStore(id, "team.edit");
  const { team, invites, country } = await asStore(id, async (tx) => ({ team: await listTeam(tx), invites: await listInvites(tx), country: (await readStore(tx)).country }));
  const choices = Object.keys(roleDoes) as Exclude<Role, "owner">[];
  return (
    <Manage id={id} title="Team" active="Team">
      <ul className="divide-y divide-line border-y border-line">
        {team.map((m) => (
          <li key={m.user_id} className="px-1 py-4">
            <p className="flex flex-wrap justify-between gap-x-5"><span className="min-w-0"><span className="block font-medium">{m.name}{m.user_id === person.id && " (you)"}</span><span className="block break-all text-soft">{m.email}</span></span><span className="font-medium">{roleNames[m.role]}</span></p>
            {m.role !== "owner" && m.user_id !== person.id && (
              <details className="mt-1"><summary className="link cursor-pointer text-[15px]">Change what {m.name.split(" ")[0]} can do</summary>
                <div className="mt-3 max-w-sm"><Form action={setMember.bind(null, id, m.user_id)} button="Save role"><Choose label="Role" name="role" initial={m.role} options={[...choices.map((r) => [r, roleNames[r]] as const), ["remove", "Remove from the team"]]} /></Form></div>
              </details>
            )}
          </li>
        ))}
        {invites.map((i) => <li key={i.id} className="flex flex-wrap justify-between gap-x-5 px-1 py-4"><span className="min-w-0"><span className="block break-all font-medium">{i.email}</span><span className="block text-soft">Invited. The link works until {dateIn(country, i.expiresAt, false)}.</span></span><span className="text-soft">{roleNames[i.role]}</span></li>)}
      </ul>
      <section className="mt-10 grid gap-10 xl:grid-cols-2">
        <div><h2 className="mb-5 text-2xl">Invite someone</h2><InviteForm storeId={id} roles={choices.map((r) => [r, roleNames[r]])} /></div>
        <div><h2 className="mb-3 text-2xl">What each role can do</h2><dl className="space-y-3">{choices.map((r) => <div key={r}><dt className="font-medium">{roleNames[r]}</dt><dd className="text-soft">{roleDoes[r]}</dd></div>)}</dl></div>
      </section>
    </Manage>
  );
}
