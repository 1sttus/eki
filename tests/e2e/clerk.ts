import { clerkSetup } from "@clerk/testing/playwright";

const api = async (path: string, init?: RequestInit) => {
  const response = await fetch(`https://api.clerk.com/v1${path}`, { ...init, headers: { Authorization: `Bearer ${process.env.CLERK_SECRET_KEY}` } });
  if (!response.ok) throw new Error(`Clerk answered ${response.status}`);
  return response.json();
};

/** Gets a testing token, then on the way out deletes the accounts this run made. */
export default async function setup() {
  const started = Date.now();
  await clerkSetup({ dotenv: false });
  return async () => {
    const users: { id: string; created_at: number; email_addresses: { email_address: string }[] }[] = await api("/users?limit=100&order_by=-created_at");
    for (const user of users)
      if (user.created_at >= started - 5_000 && user.email_addresses.every((e) => e.email_address.endsWith("+clerk_test@example.com")))
        await api(`/users/${user.id}`, { method: "DELETE" });
  };
}
