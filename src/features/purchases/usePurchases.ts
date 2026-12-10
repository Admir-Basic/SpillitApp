import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { create } from 'zustand';

import { fetchStoreProducts, purchaseProduct, purchasesConfigured, type PurchaseOutcome } from './revenuecat';

/** How long we show "processing" while waiting for the backend webhook → socket event. */
const PROCESSING_TIMEOUT_MS = 90_000;

type PendingPurchase = { productId: string; groupId: string | null; startedAt: number };

type PurchaseState = {
  /** A store purchase went through and we're waiting for the backend to deliver it. */
  pending: PendingPurchase | null;
};

export const usePurchaseStore = create<PurchaseState>()(() => ({ pending: null }));

let pendingTimer: ReturnType<typeof setTimeout> | null = null;

function markPending(productId: string, groupId: string | null): void {
  if (pendingTimer) clearTimeout(pendingTimer);
  usePurchaseStore.setState({ pending: { productId, groupId, startedAt: Date.now() } });
  pendingTimer = setTimeout(() => usePurchaseStore.setState({ pending: null }), PROCESSING_TIMEOUT_MS);
}

/** Called by the realtime handlers when the backend delivered something (coins:updated / pack:unlocked). */
export function clearPendingPurchase(match?: { groupId?: string }): void {
  const { pending } = usePurchaseStore.getState();
  if (!pending) return;
  if (match?.groupId && pending.groupId !== match.groupId) return;
  if (pendingTimer) clearTimeout(pendingTimer);
  pendingTimer = null;
  usePurchaseStore.setState({ pending: null });
}

/** Localized store prices (RevenueCat) keyed by product id; empty when the store isn't available. */
export function useStoreProducts(productIds: readonly string[]) {
  const ids = [...new Set(productIds)].sort();
  return useQuery({
    queryKey: ['revenuecat', 'products', ...ids],
    queryFn: () => fetchStoreProducts(ids),
    enabled: purchasesConfigured && ids.length > 0,
    staleTime: 30 * 60_000,
    retry: 1,
  });
}

/**
 * Buys a store product. On success the purchase is "processing" until the backend's socket event arrives
 * (or a timeout) — the app never grants anything itself.
 */
export function useStorePurchase() {
  const [buying, setBuying] = useState<string | null>(null);
  const pending = usePurchaseStore((s) => s.pending);

  const buy = async (productId: string, opts: { groupId?: string } = {}): Promise<PurchaseOutcome> => {
    setBuying(productId);
    try {
      const outcome = await purchaseProduct(productId, opts);
      if (outcome === 'purchased') markPending(productId, opts.groupId ?? null);
      return outcome;
    } finally {
      setBuying(null);
    }
  };

  return { buy, buying, pending, available: purchasesConfigured };
}
