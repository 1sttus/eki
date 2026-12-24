import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins";
import { authPool } from "@/db/client";
import { env } from "@/lib/env";
import { urlFor } from "@/lib/hosts";
import { emailReady, sendEmail } from "./email";

function create() {
  const base = env.baseDomain;
  const secure = urlFor(base, null).startsWith("https:");
  return betterAuth({
    appName: "EKI",
    database: authPool(),
    secret: env.authSecret,
    baseURL: { allowedHosts: [`app.${base}`, `admin.${base}`], protocol: secure ? "https" : "http" },
    trustedOrigins: [urlFor(base, "app", ""), urlFor(base, "admin", "")],
    user: { additionalFields: { phone: { type: "string", required: false } } },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 10,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) =>
        sendEmail({
          to: user.email,
          subject: "Reset your EKI password",
          text: "Someone asked to reset the password for this account. If it was you, choose a new one within the hour. If not, ignore this email and nothing changes.",
          link: { label: "Choose a new password", url },
        }),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) =>
        sendEmail({
          to: user.email,
          subject: "Confirm your email for EKI",
          text: `Hello ${user.name}. Confirm this email address to start setting up your shop. The link works for one hour.`,
          link: { label: "Confirm email", url },
        }),
    },
    session: { expiresIn: 60 * 60 * 24 * 14, updateAge: 60 * 60 * 24 },
    rateLimit: {
      enabled: process.env.EKI_RATE_LIMIT !== "off",
      storage: "database",
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 60, max: 6 },
        "/sign-up/email": { window: 3600, max: 10 },
        "/request-password-reset": { window: 3600, max: 6 },
        "/send-verification-email": { window: 3600, max: 6 },
        "/two-factor/verify-totp": { window: 60, max: 6 },
      },
    },
    advanced: {
      database: { generateId: "uuid" },
      useSecureCookies: secure,
      ipAddress: env.clientIpHeader ? { ipAddressHeaders: [env.clientIpHeader] } : undefined,
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/sign-up/email" && !emailReady())
          throw new APIError("SERVICE_UNAVAILABLE", { message: "Sign-up is not open yet. Email sending still needs to be set up." });
      }),
    },
    plugins: [twoFactor({ issuer: "EKI" }), nextCookies()],
  });
}

const held = globalThis as unknown as { ekiAuth?: ReturnType<typeof create> };
export const auth = () => (held.ekiAuth ??= create());
