import { AuthFrame, ForgotForm } from "@/modules/accounts/forms";

export const metadata = { title: "Reset your password" };
export default function Page() {
  return <AuthFrame title="Reset your password"><ForgotForm /></AuthFrame>;
}
