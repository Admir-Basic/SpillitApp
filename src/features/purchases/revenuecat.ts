/**
 * Real-money purchases through RevenueCat (PLAN.md §7.2).
 *
 * The app only *buys*: RevenueCat → backend webhook (/webhooks/revenuecat) grants coins / packs / premium and the
 * backend tells us over the socket (`coins:updated`, `pack:unlocked`). The app never grants anything itself.
 *
 * - The SDK is loaded lazily (dynamic import) and configured once; a missing key (EXPO_PUBLIC_REVENUECAT_*_KEY),
 *   a missing native module or any SDK error only disables purchases — it never crashes the app.
 * - RevenueCat app user id = our user id (`Purchases.logIn`), so the webhook knows who bought.
 * - Group products (`pack_*`, `premium_group`) carry the subscriber attribute `groupId`, set right before buying.
 */
import { Platform } from 'react-native';
import type { PurchasesStoreProduct } from 'react-native-purchases';

import { env } from '@/config/env';
import { useSessionStore } from '@/stores/session';

type PurchasesModule = typeof import('react-native-purchases');
type PurchasesClass = PurchasesModule['default'];

export type StoreProduct = Pick<PurchasesStoreProduct, 'identifier' | 'priceString' | 'price' | 'currencyCode' | 'title'>;

export type PurchaseOutcome = 'purchased' | 'cancelled';

/** Public SDK key for this platform, if configured. */
function apiKey(): string | undefined {
  if (Platform.OS === 'android') return env.revenueCatAndroidKey;
  if (Platform.OS === 'ios') return env.revenueCatIosKey;
  return undefined;
}

/** Purchases are possible in this build (a key exists). The SDK can still fail later — callers handle errors. */
export const purchasesConfigured = !!apiKey();

let sdk: Promise<{ Purchases: PurchasesClass; mod: PurchasesModule } | null> | null = null;
let loggedInAs: string | null = null;

/** Lazily imports + configures the SDK once. Resolves null when purchases aren't available. */
function loadSdk(): Promise<{ Purchases: PurchasesClass; mod: PurchasesModule } | null> {
  if (sdk) return sdk;
  sdk = (async () => {
    const key = apiKey();
    if (!key) return null;
    try {
      const mod = await import('react-native-purchases');
      const Purchases = mod.default;
      if (__DEV__) void Purchases.setLogLevel(mod.LOG_LEVEL.WARN).catch(() => undefined);
      const userId = useSessionStore.getState().user?.id ?? null;
      Purchases.configure({ apiKey: key, appUserID: userId });
      loggedInAs = userId;
      return { Purchases, mod };
    } catch (err) {
      console.warn('[purchases] RevenueCat unavailable', err);
      return null;
    }
  })();
  return sdk;
}

/** Makes sure RevenueCat's app user id is our user id (the webhook maps purchases by it). */
async function ensureLoggedIn(Purchases: PurchasesClass): Promise<string> {
  const userId = useSessionStore.getState().user?.id;
  if (!userId) throw new Error('No session user');
  if (loggedInAs !== userId) {
    await Purchases.logIn(userId);
    loggedInAs = userId;
  }
  return userId;
}

/** Localized store prices for these product ids (empty map when the store isn't available). */
export async function fetchStoreProducts(productIds: readonly string[]): Promise<Record<string, StoreProduct>> {
  const loaded = await loadSdk();
  if (!loaded || productIds.length === 0) return {};
  const { Purchases, mod } = loaded;
  const products = await Purchases.getProducts([...productIds], mod.PRODUCT_CATEGORY.NON_SUBSCRIPTION);
  const byId: Record<string, StoreProduct> = {};
  for (const p of products) {
    byId[p.identifier] = {
      identifier: p.identifier,
      priceString: p.priceString,
      price: p.price,
      currencyCode: p.currencyCode,
      title: p.title,
    };
  }
  return byId;
}

/**
 * Buys one product. `groupId` is required for group products (packs, premium group) — it is sent as the
 * RevenueCat subscriber attribute the backend webhook reads. Resolves 'cancelled' when the user backs out.
 */
export async function purchaseProduct(productId: string, opts: { groupId?: string } = {}): Promise<PurchaseOutcome> {
  const loaded = await loadSdk();
  if (!loaded) throw new Error('Store not available');
  const { Purchases, mod } = loaded;
  await ensureLoggedIn(Purchases);
  // Always (re)set: an old groupId must never ride along with a later purchase.
  await Purchases.setAttributes({ groupId: opts.groupId ?? null });
  const [product] = await Purchases.getProducts([productId], mod.PRODUCT_CATEGORY.NON_SUBSCRIPTION);
  if (!product) throw new Error(`Unknown store product ${productId}`);
  try {
    await Purchases.purchaseStoreProduct(product);
    return 'purchased';
  } catch (err) {
    const e = err as { code?: string; userCancelled?: boolean | null };
    if (e.userCancelled || e.code === mod.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return 'cancelled';
    throw err;
  }
}

/** "Restore purchases" (premium is non-consumable): RevenueCat re-sends the receipts, the backend re-grants. */
export async function restorePurchases(): Promise<void> {
  const loaded = await loadSdk();
  if (!loaded) throw new Error('Store not available');
  await ensureLoggedIn(loaded.Purchases);
  await loaded.Purchases.restorePurchases();
}
