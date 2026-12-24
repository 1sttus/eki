import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Form } from "@/components/form";
import { Notice } from "@/components/ui";
import { SignOut } from "@/modules/accounts/forms";
import { getPerson } from "@/modules/accounts/session";
import { joinTeam } from "@/modules/stores/business-actions";
import { roleDoes, roleNames, type Role } from "@/modules/stores/permissions";
import { findInvite } from "@/modules/stores/team";
import { Shell } from "../../shell";

export const metadata: Metadata = { title: "Join a team", robots: { index: false }, referrer: "same-origin" };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const person = await getPerson();
  if (!person) redirect(`/sign-in?join=${encodeURIComponent(token)}`);
  const found = await findInvite(person.id, token);
  if (!found) return <Shell><h1 className="mb-5 text-4xl">This invitation has ended</h1><p>It has been used, or its 7 days are over. Ask the shop for a new one.</p></Shell>;
  if (found.email !== person.email.toLowerCase())
    return <Shell><h1 className="mb-5 text-4xl">This is for someone else</h1><Notice tone="plain">You are signed in as {person.email}, and this invitation went to a different email. Sign out, then open the link again and use that one.</Notice><p className="mt-5"><SignOut /></p></Shell>;
  return (
    <Shell>
      <h1 className="text-4xl">Join {found.store_name}</h1>
      <p className="mb-7 mt-3 max-w-prose text-lg">You are invited as {roleNames[found.role].toLowerCase()}. {roleDoes[found.role as Exclude<Role, "owner">]}</p>
      <Form action={joinTeam.bind(null, token)} button="Join the team" busy="Joining" />
    </Shell>
  );
}
