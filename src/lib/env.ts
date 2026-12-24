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
  get authSecret() {
    const secret = required("BETTER_AUTH_SECRET");
    if (secret.length < 32) throw new Error("BETTER_AUTH_SECRET must be at least 32 characters");
    return secret;
  },
  get resendKey() {
    return process.env.RESEND_API_KEY || null;
  },
  get emailFrom() {
    return process.env.EMAIL_FROM || "EKI <hello@eki.store>";
  },
  /** Set by local runs and tests: messages become files instead of being sent. */
  get mailDir() {
    return process.env.MAIL_DIR || (process.env.NODE_ENV === "production" ? null : ".mail");
  },
  get clientIpHeader() {
    return process.env.CLIENT_IP_HEADER || null;
  },
};
