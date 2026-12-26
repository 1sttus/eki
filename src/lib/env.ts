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
  /**
   * Shops whose own subdomain has a certificate: "yes" for all of them, or their names with commas between.
   * Giving out an address without one would show visitors a security warning.
   */
  get shopSubdomains(): "all" | string[] {
    const value = (process.env.SHOP_SUBDOMAINS ?? "").trim().toLowerCase();
    return value === "yes" ? "all" : value.split(/[\s,]+/).filter(Boolean);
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
   * whose balance pays for refunds, because if it is èki's, a shop's refunds would come out of èki's money.
   */
  get paystackKey() {
    const key = process.env.PAYSTACK_SECRET_KEY || null;
    if (key?.startsWith("sk_live_") && process.env.PAYSTACK_LIVE_CONFIRMED !== "yes") return null;
    return key;
  },
  /** For administrators, who need to know why online payment is off. Says nothing of the key itself. */
  get paystackState(): "off" | "test" | "live" | "unconfirmed" {
    if (!process.env.PAYSTACK_SECRET_KEY) return "off";
    if (!this.paystackKey) return "unconfirmed";
    return this.paystackKey.startsWith("sk_live_") ? "live" : "test";
  },
  get paystackWebhookSecret() {
    return process.env.PAYSTACK_WEBHOOK_SECRET || null;
  },
  /** Only needed away from Vercel, which signs the app in to its AI Gateway by itself. */
  get aiKey() {
    return process.env.AI_GATEWAY_API_KEY || null;
  },
  get assistantModel() {
    return process.env.ASSISTANT_MODEL || "anthropic/claude-opus-5.6";
  },
  /** The most questions the assistant answers in a day, which is also the most it can cost. */
  get assistantDaily() {
    const n = Number(process.env.ASSISTANT_DAILY ?? 100);
    return Number.isInteger(n) && n >= 0 ? n : 100;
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
