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
  /** Clerk's address for this app, which its publishable key spells out. */
  get clerkOrigin() {
    const key = required("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY");
    return `https://${atob(key.replace(/^pk_(test|live)_/, "")).replace(/\$$/, "")}`;
  },
};
