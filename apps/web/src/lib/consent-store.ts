export interface ConsentPreferences {
  version: 1;
  essential: true;
  personalization: boolean;
  updatedAt: string;
}

export const CONSENT_STORAGE_KEY = "tramea_consent_v1";
export const CONSENT_CHANGED_EVENT = "tramea:consent-changed";
export const CONSENT_OPEN_EVENT = "tramea:open-consent";

export function parseConsent(raw: string | null): ConsentPreferences | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ConsentPreferences>;
    if (
      parsed &&
      parsed.version === 1 &&
      typeof parsed.personalization === "boolean" &&
      typeof parsed.updatedAt === "string"
    ) {
      return {
        version: 1,
        essential: true,
        personalization: parsed.personalization,
        updatedAt: parsed.updatedAt,
      };
    }
  } catch {
    // Ignore malformed consent records
  }
  return null;
}

export function loadConsent(): ConsentPreferences | null {
  if (typeof window === "undefined") return null;
  try {
    return parseConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function saveConsent(personalization: boolean): ConsentPreferences {
  const next: ConsentPreferences = {
    version: 1,
    essential: true,
    personalization,
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(next));
      document.cookie = `tramea_consent=${personalization ? "all" : "essential"}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // Ignore storage restrictions
    }
    window.dispatchEvent(new CustomEvent(CONSENT_CHANGED_EVENT, { detail: next }));
  }
  return next;
}

export function isPersonalizationAllowed(): boolean {
  const consent = loadConsent();
  // Before explicit choice, allow standard local browsing; if visitor explicitly rejects, disable strictly
  return consent ? consent.personalization : true;
}

export function openConsentPreferences(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(CONSENT_OPEN_EVENT));
  }
}
