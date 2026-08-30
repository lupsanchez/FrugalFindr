/** Vercel may inject env vars as empty strings; treat those as unset. */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) return raw.replace(/\/$/, "");
  return "https://frugalfindr.com";
}
