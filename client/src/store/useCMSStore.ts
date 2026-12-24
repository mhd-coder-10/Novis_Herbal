import { create } from 'zustand';
import api from '../services/api';
import { CMSData } from '../types';

const CMS_CACHE_KEY = 'novise_cms_cache_v1';

interface CMSState {
  cms: CMSData | null;
  isLoading: boolean;
  fetchCMS: (force?: boolean) => Promise<void>;
  updateCMSState: (newCMS: CMSData) => void;
}

const readCachedCMS = (): CMSData | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CMS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.cms && typeof parsed.cms === 'object') {
      return parsed.cms;
    }
  } catch {
    // ignore corrupt cache
  }
  return null;
};

const writeCachedCMS = (cms: CMSData) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CMS_CACHE_KEY, JSON.stringify({ cms, cachedAt: Date.now() }));
  } catch {
    // ignore storage quota errors
  }
};

const initialCachedCMS = readCachedCMS();
let inFlightCMSPromise: Promise<void> | null = null;

export const useCMSStore = create<CMSState>((set, get) => ({
  cms: initialCachedCMS,
  isLoading: initialCachedCMS === null,

  fetchCMS: async (force = false) => {
    if (inFlightCMSPromise && !force) {
      return inFlightCMSPromise;
    }

    const request = (async () => {
      try {
        const res = await api.get('/cms', {
          params: force ? { _t: Date.now() } : undefined
        });
        if (res.data?.success && res.data.cms) {
          writeCachedCMS(res.data.cms);
          set({ cms: res.data.cms, isLoading: false });
        } else {
          set({ isLoading: false });
        }
      } catch (err) {
        console.warn('Using local fallback CMS');
        if (get().isLoading) {
          set({ isLoading: false });
        }
      } finally {
        inFlightCMSPromise = null;
      }
    })();

    inFlightCMSPromise = request;
    return request;
  },

  updateCMSState: (newCMS) => {
    writeCachedCMS(newCMS);
    set({ cms: newCMS });
  },
}));
