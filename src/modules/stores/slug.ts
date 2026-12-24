export function suggestSlug(name: string) {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
  return slug.length >= 3 ? slug : slug ? `${slug}-shop` : "";
}

export function slugProblem(slug: string): string | null {
  if (slug.length < 3) return "Use at least 3 characters.";
  if (slug.length > 40) return "Use 40 characters or fewer.";
  if (!/^[a-z0-9-]+$/.test(slug)) return "Use small letters, numbers and hyphens only.";
  if (/^-|-$/.test(slug)) return "Start and end with a letter or number.";
  // "xn--" marks an encoded name that browsers can display as different letters.
  if (slug.slice(2, 4) === "--") return "Use a single hyphen between words.";
  return null;
}
