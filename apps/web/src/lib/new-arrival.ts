export const NEW_ARRIVAL_WINDOW_HOURS = 48;
export const NEW_ARRIVAL_WINDOW_MS = NEW_ARRIVAL_WINDOW_HOURS * 60 * 60 * 1000;

export function getNewArrivalCutoff(now = Date.now()): Date {
  return new Date(now - NEW_ARRIVAL_WINDOW_MS);
}

/**
 * A product counts as a New Arrival strictly while it was created within
 * the last 48 hours. After 48 hours it automatically stops showing as New.
 */
export function isProductNewArrival(
  createdAt: Date | string | null | undefined,
  now = Date.now()
): boolean {
  if (!createdAt) return false;
  const ts = typeof createdAt === "string" ? Date.parse(createdAt) : createdAt.getTime();
  if (!Number.isFinite(ts)) return false;
  const ageMs = now - ts;
  return ageMs >= 0 && ageMs <= NEW_ARRIVAL_WINDOW_MS;
}

export function formatNewArrivalTimeLeft(
  createdAt: Date | string | null | undefined,
  now = Date.now()
): string | null {
  if (!isProductNewArrival(createdAt, now)) return null;
  const ts = typeof createdAt === "string" ? Date.parse(createdAt) : (createdAt as Date).getTime();
  const remainingMs = Math.max(0, NEW_ARRIVAL_WINDOW_MS - (now - ts));
  const hours = Math.floor(remainingMs / (60 * 60 * 1000));
  if (hours >= 1) return `${hours}h left in New`;
  const mins = Math.max(1, Math.floor(remainingMs / (60 * 1000)));
  return `${mins}m left in New`;
}
