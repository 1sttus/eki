const required = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
};

// Read when used, not at import, so a build needs no secrets.
export const env = {
  get baseDomain() {
    return (process.env.BASE_DOMAIN || "localhost:3000").toLowerCase();
  },
  get databaseUrl() {
    return required("DATABASE_URL");
  },
  get appDbPassword() {
    return required("APP_DB_PASSWORD");
  },
  /** Encrypts administrators' two-step secrets. Changing it makes them set up again. */
  get twoStepSecret() {
    const secret = required("TWO_STEP_SECRET");
    if (secret.length < 32) throw new Error("TWO_STEP_SECRET must be at least 32 characters");
    return secret;
  },
  /**
   * Paystack's secret key, or null while online payment is off. A live key counts only once someone has confirmed
   * whose balance pays for refunds, because if it is EKI's, a shop's refunds would come out of EKI's money.
   */
  get paystackKey() {
    const key = process.env.PAYSTACK_SECRET_KEY || null;
    if (key?.startsWith("sk_live_") && process.env.PAYSTACK_LIVE_CONFIRMED !== "yes") return null;
    return key;
  },
  get paystackWebhookSecret() {
    return process.env.PAYSTACK_WEBHOOK_SECRET || null;
  },
  /** Null while email is off. */
  get resendKey() {
    return process.env.RESEND_API_KEY || null;
  },
  get mailFrom() {
    return process.env.MAIL_FROM || `orders@${this.baseDomain.replace(/:\d+$/, "")}`;
  },
  /** Clerk's address for this app, which its publishable key spells out. */
  get clerkOrigin() {
    const key = required("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY");
    return `https://${atob(key.replace(/^pk_(test|live)_/, "")).replace(/\$$/, "")}`;
  },
};
