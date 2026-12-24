import { requireAdmin } from "@/modules/accounts/session";
import { activity } from "@/modules/administration/service";
import { ActivityTable } from "../parts";

export default async function Page() {
  await requireAdmin();
  return <><h1 className="mb-6 text-4xl">Activity</h1><ActivityTable rows={await activity()} /></>;
}
