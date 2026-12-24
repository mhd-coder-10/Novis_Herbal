import { create } from 'zustand';
import api from '../services/api';
import type { Product } from '../types';

const PRODUCTS_CACHE_KEY = 'novise_products_cache_v1';

interface ProductState {
  products: Product[];
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  comboDiscount: number;
  comboProduct: Product | null;
  fetchProducts: (force?: boolean) => Promise<void>;
  getProductDiscount: (slugOrId: string) => number;
}

const calculateDiscount = (product?: Product | null): number => {
  if (!product) return 57; // safe fallback
  if (typeof product.discountPercent === 'number' && product.discountPercent > 0) {
    return product.discountPercent;
  }
  if (product.mrp && product.sellingPrice && product.mrp > product.sellingPrice) {
    return Math.round(((product.mrp - product.sellingPrice) / product.mrp) * 100);
  }
  return 57;
};

const resolveComboInfo = (productList: Product[]) => {
  const foundCombo =
    productList.find((p) => p.isCombo) ||
    productList.find((p) => p.slug === 'novise-hair-oil-shampoo-combo') ||
    productList.find((p) => p.slug?.toLowerCase().includes('combo')) ||
    productList.find((p) => p.name?.toLowerCase().includes('combo')) ||
    null;

  return {
    comboProduct: foundCombo,
    comboDiscount: calculateDiscount(foundCombo)
  };
};

const readCachedProducts = (): Product[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PRODUCTS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.products) && parsed.products.length > 0) {
      return parsed.products;
    }
  } catch {
    // ignore corrupt cache
  }
  return [];
};

const writeCachedProducts = (products: Product[]) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      PRODUCTS_CACHE_KEY,
      JSON.stringify({ products, cachedAt: Date.now() })
    );
  } catch {
    // ignore storage quota errors
  }
};

const initialCachedProducts = readCachedProducts();
const initialCombo = resolveComboInfo(initialCachedProducts);
let inFlightProductsPromise: Promise<void> | null = null;

export const useProductStore = create<ProductState>((set, get) => ({
  products: initialCachedProducts,
  isLoading: initialCachedProducts.length === 0,
  isRefreshing: false,
  error: null,
  comboDiscount: initialCombo.comboDiscount,
  comboProduct: initialCombo.comboProduct,

  fetchProducts: async (force = false) => {
    if (inFlightProductsPromise && !force) {
      return inFlightProductsPromise;
    }

    const hasExisting = get().products.length > 0;
    set({
      isLoading: !hasExisting,
      isRefreshing: hasExisting,
      error: null
    });

    const request = (async () => {
      try {
        const res = await api.get('/products', {
          params: force ? { _t: Date.now() } : undefined
        });
        if (res.data?.success && Array.isArray(res.data.products)) {
          const productList: Product[] = res.data.products;
          const { comboProduct, comboDiscount } = resolveComboInfo(productList);

          writeCachedProducts(productList);
          set({
            products: productList,
            comboProduct,
            comboDiscount,
            isLoading: false,
            isRefreshing: false,
            error: null
          });
        } else {
          set({ isLoading: false, isRefreshing: false });
        }
      } catch (err: any) {
        console.warn('Failed to load global products:', err);
        set({
          isLoading: false,
          isRefreshing: false,
          error: get().products.length === 0 ? 'Could not reach store server. Please tap retry.' : null
        });
      } finally {
        inFlightProductsPromise = null;
      }
    })();

    inFlightProductsPromise = request;
    return request;
  },

  getProductDiscount: (slugOrId: string) => {
    const list = get().products;
    const p = list.find((item) => item._id === slugOrId || item.slug === slugOrId);
    if (!p) return 0;
    return calculateDiscount(p);
  }
}));

// Automatic live synchronization when any product is updated in Admin panel
if (typeof window !== 'undefined') {
  window.addEventListener('novise:product-updated', () => {
    useProductStore.getState().fetchProducts(true);
  });
}
