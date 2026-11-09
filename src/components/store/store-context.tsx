'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { getCopy, marketInfo, formatMoney, localizeError } from '@/lib/i18n';
import type { MarketCode, Cart, User, Product } from '@/lib/store-types';
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const payload = await response.json().catch(() => ({ error: 'Request failed' }));
  if (!response.ok) throw new ApiError(payload.error || 'Request failed', response.status);
  return payload as T;
}
export function useResource<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null),
    [loading, setLoading] = useState(Boolean(url)),
    [error, setError] = useState(''),
    [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    if (!url) {
      setLoading(false);
      setData(null);
      setError('');
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setData(null);
    api<T>(url, { signal: controller.signal })
      .then(setData)
      .catch((e) => {
        if (e.name !== 'AbortError') setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [url, version]);
  return { data, loading, error, reload, setData };
}
type StoreContextType = {
  market: MarketCode;
  t: ReturnType<typeof getCopy>;
  money: (amount: number, currency?: string) => string;
  href: (path?: string) => string;
  user: User | null;
  authLoading: boolean;
  refreshUser: () => Promise<void>;
  cart: Cart | null;
  cartCount: number;
  refreshCart: () => Promise<void>;
  favoriteIds: string[];
  toggleFavorite: (id: string) => Promise<void>;
  addItem: (variantId: string, quantity?: number) => Promise<void>;
  notify: (message: string, error?: boolean) => void;
};
const StoreContext = createContext<StoreContextType | null>(null);
export function StoreProvider({ market, children }: { market: MarketCode; children: ReactNode }) {
  const t = getCopy(market);
  const [user, setUser] = useState<User | null>(null),
    [authLoading, setAuthLoading] = useState(true),
    [cart, setCart] = useState<Cart | null>(null),
    [favoriteIds, setFavoriteIds] = useState<string[]>([]),
    [toast, setToast] = useState<{ message: string; error?: boolean } | null>(null);
  const notify = useCallback(
    (message: string, error = false) =>
      setToast({ message: error ? localizeError(message, market) : message, error }),
    [market],
  );
  const refreshUser = useCallback(async () => {
    try {
      const d = await api<{ user: User | null }>('/api/auth/me');
      setUser(d.user);
    } finally {
      setAuthLoading(false);
    }
  }, []);
  const refreshCart = useCallback(async () => {
    const d = await api<{ cart: Cart }>(`/api/cart?market=${market}`);
    setCart(d.cart);
  }, [market]);
  useEffect(() => {
    refreshUser().catch(() => {});
  }, [refreshUser]);
  useEffect(() => {
    setCart(null);
    setFavoriteIds([]);
    refreshCart().catch(() => {});
    api<{ items: Product[] }>(`/api/favorites?market=${market}`)
      .then((d) => setFavoriteIds(d.items.map((p) => p.id)))
      .catch(() => {});
    document.documentElement.lang = marketInfo[market].locale;
    try {
      localStorage.setItem('isb-market', market);
    } catch {}
    document.cookie = `isb-market=${market};path=/;max-age=31536000;SameSite=Lax`;
  }, [market, refreshCart, user?.id]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  const addItem = async (variantId: string, quantity = 1) => {
    await api('/api/cart', {
      method: 'POST',
      body: JSON.stringify({ market, variantId, quantity }),
    });
    await refreshCart();
    notify(t.added);
  };
  const toggleFavorite = async (productId: string) => {
    const removing = favoriteIds.includes(productId);
    const d = await api<{ items: Product[] }>(`/api/favorites?market=${market}`, {
      method: removing ? 'DELETE' : 'POST',
      body: JSON.stringify({ productId, market }),
    });
    setFavoriteIds(d.items.map((p) => p.id));
    notify(removing ? t.removedFavorite : t.saved);
  };
  return (
    <StoreContext.Provider
      value={{
        market,
        t,
        money: (a, c) => formatMoney(a, c || marketInfo[market].currency, market),
        href: (p = '') => `/${market}${p}`,
        user,
        authLoading,
        refreshUser,
        cart,
        cartCount: cart?.items.reduce((n, i) => n + i.quantity, 0) || 0,
        refreshCart,
        favoriteIds,
        toggleFavorite,
        addItem,
        notify,
      }}
    >
      {children}
      {toast && (
        <div
          className={`store-toast ${toast.error ? 'is-error' : ''}`}
          role={toast.error ? 'alert' : 'status'}
        >
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} aria-label={t.close}>
            ×
          </button>
        </div>
      )}
    </StoreContext.Provider>
  );
}
export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error('Store provider is missing');
  return value;
}
