import Link from "next/link";
import { AuthFrame } from "@/modules/accounts/forms";

export const metadata = { title: "Check your email" };
export default function Page() {
  return (
    <AuthFrame title="Check your email">
      <p>We sent you a link. Open it on this device to confirm your email and start your shop.</p>
      <p className="mt-4 text-soft">Nothing after a few minutes? Look in spam. If you already had an account with that email, no new one was made, so <Link className="link" href="/sign-in">sign in</Link> or <Link className="link" href="/forgot-password">reset your password</Link>.</p>
    </AuthFrame>
  );
}
