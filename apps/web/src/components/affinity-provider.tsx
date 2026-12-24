"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  AFFINITY_STORAGE_KEY,
  clearStoredAffinityState,
  createEmptyAffinityState,
  getTopAffinityCategories,
  getTopAffinityProductIds,
  hasAffinitySignals,
  loadAffinityState,
  parseAffinityState,
  rankProductsByAffinity,
  recordAffinitySignal,
  saveAffinityState,
  type AffinitySignal,
  type AffinityState,
} from "@/lib/affinity-store";
import {
  CONSENT_CHANGED_EVENT,
  isPersonalizationAllowed,
  type ConsentPreferences,
} from "@/lib/consent-store";

interface AffinityContextValue {
  state: AffinityState;
  hydrated: boolean;
  hasSignals: boolean;
  track: (signal: AffinitySignal, item: { id: string; categorySlug: string }) => void;
  rank: <T extends { id: string; categorySlug: string }>(
    products: T[],
    options?: { excludeIds?: string[]; boostCategory?: string }
  ) => T[];
  getTopProductIds: (limit?: number, excludeIds?: string[]) => string[];
  getTopCategories: (limit?: number) => string[];
  clear: () => void;
}

const AffinityContext = createContext<AffinityContextValue | null>(null);

const SWATCH_THROTTLE_MS = 4000;

export function AffinityProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AffinityState>(createEmptyAffinityState);
  const [hydrated, setHydrated] = useState(false);
  const swatchThrottleRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    if (isPersonalizationAllowed()) {
      setState(loadAffinityState());
    } else {
      clearStoredAffinityState();
      setState(createEmptyAffinityState());
    }
    setHydrated(true);

    function onStorage(e: StorageEvent) {
      if (e.key === AFFINITY_STORAGE_KEY && isPersonalizationAllowed()) {
        setState(parseAffinityState(e.newValue));
      }
    }
    function onConsentChanged(e: Event) {
      const detail = (e as CustomEvent<ConsentPreferences>).detail;
      if (detail && !detail.personalization) {
        clearStoredAffinityState();
        swatchThrottleRef.current.clear();
        setState(createEmptyAffinityState());
      }
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener(CONSENT_CHANGED_EVENT, onConsentChanged);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(CONSENT_CHANGED_EVENT, onConsentChanged);
    };
  }, []);

  const track = useCallback(
    (signal: AffinitySignal, item: { id: string; categorySlug: string }) => {
      if (!item.id || !item.categorySlug) return;
      if (!isPersonalizationAllowed()) return;

      // Throttle rapid swatch hover/focus events per product
      if (signal === "swatch") {
        const now = Date.now();
        const last = swatchThrottleRef.current.get(item.id) ?? 0;
        if (now - last < SWATCH_THROTTLE_MS) return;
        swatchThrottleRef.current.set(item.id, now);
      }

      setState((prev) => {
        const next = recordAffinitySignal(prev, signal, item);
        saveAffinityState(next);
        return next;
      });
    },
    []
  );

  const rank = useCallback(
    <T extends { id: string; categorySlug: string }>(
      products: T[],
      options?: { excludeIds?: string[]; boostCategory?: string }
    ): T[] => rankProductsByAffinity(products, state, options),
    [state]
  );

  const getTopProductIds = useCallback(
    (limit = 12, excludeIds: string[] = []) =>
      getTopAffinityProductIds(state, limit, Date.now(), excludeIds),
    [state]
  );

  const getTopCategories = useCallback(
    (limit = 4) => getTopAffinityCategories(state, limit, Date.now()),
    [state]
  );

  const clear = useCallback(() => {
    clearStoredAffinityState();
    swatchThrottleRef.current.clear();
    setState(createEmptyAffinityState());
  }, []);

  const hasSignals = useMemo(() => hasAffinitySignals(state), [state]);

  const value = useMemo<AffinityContextValue>(
    () => ({
      state,
      hydrated,
      hasSignals,
      track,
      rank,
      getTopProductIds,
      getTopCategories,
      clear,
    }),
    [state, hydrated, hasSignals, track, rank, getTopProductIds, getTopCategories, clear]
  );

  return <AffinityContext.Provider value={value}>{children}</AffinityContext.Provider>;
}

export function useAffinity() {
  const ctx = useContext(AffinityContext);
  if (!ctx) {
    throw new Error("useAffinity must be used inside AffinityProvider");
  }
  return ctx;
}
