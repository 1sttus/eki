/** Where to go after signing in. Only an invitation's own page, so a link can never send someone elsewhere. */
export const afterSignIn = (join: unknown) => (typeof join === "string" && /^[\w-]{32}$/.test(join) ? `/join/${join}` : null);
