import type { Gateway, Provider } from "./gateway";
import { paystack } from "./paystack";

const all: Record<Provider, Gateway> = { paystack };
/** The company behind a payment that already exists. Null for money that changed hands without one. */
export const gatewayFor = (provider: string): Gateway | null => (Object.hasOwn(all, provider) ? all[provider as Provider] : null);
/** The company new online payments go through. */
export const PROVIDER: Provider = "paystack";
export const gateway = all[PROVIDER];
