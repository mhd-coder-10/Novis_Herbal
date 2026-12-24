import axios from 'axios';
import { useAuthStore } from '../store/useAuthStore';

// Unified Backend URL: accepts VITE_SERVER_URL (with or without /api)
const rawUrl = (
  import.meta.env.VITE_SERVER_URL ||
  import.meta.env.VITE_BACKEND_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:5000'
).trim();

export const SERVER_URL = rawUrl.replace(/\/api\/?$/, '').replace(/\/+$/, '');
export const API_BASE_URL = `${SERVER_URL}/api`;

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 25000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // Securely sends httpOnly cookies directly to the backend
});

// Request interceptor
api.interceptors.request.use((config) => {
  // If sending FormData (file uploads), let the browser set multipart/form-data with boundary
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type'];
  }
  // Attach token from in-memory store if available (never stored in localStorage)
  const memoryToken = useAuthStore.getState().token;
  if (memoryToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${memoryToken}`;
  }
  return config;
});

// Automatic retry interceptor for transient network / Render cold-start errors on idempotent GET requests
const MAX_GET_RETRIES = 3;
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error?.config as (typeof error.config & { _retryCount?: number; _noRetry?: boolean }) | undefined;
    if (!config || config._noRetry) {
      return Promise.reject(error);
    }

    const method = (config.method || 'get').toLowerCase();
    const status = error?.response?.status;
    const isTransientFailure =
      !error?.response || // Network error or timeout (Render waking up / mobile network drop)
      status === 502 ||
      status === 503 ||
      status === 504 ||
      error.code === 'ECONNABORTED' ||
      error.code === 'ERR_NETWORK';

    if (method === 'get' && isTransientFailure) {
      config._retryCount = (config._retryCount || 0) + 1;
      if (config._retryCount <= MAX_GET_RETRIES) {
        const delayMs = config._retryCount * 1500;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        return api(config);
      }
    }

    return Promise.reject(error);
  }
);

// Helper for product image fallbacks
export const getFallbackProductImage = (nameOrSlug?: string): string => {
  const s = (nameOrSlug || '').toLowerCase();
  if (s.includes('shampoo')) return '/images/products/shampoo.jpg';
  if (s.includes('oil')) return '/images/products/hair-oil.jpg';
  if (s.includes('combo') || s.includes('kit')) return '/images/products/combo.jpg';
  return '/images/placeholder.jpg';
};

/**
 * Injects automatic WebP/AVIF format, quality & width optimization on Cloudinary image URLs
 * so mobile and desktop browsers download fast lightweight images.
 */
export const optimizeCloudinaryUrl = (url: string, width = 900): string => {
  const marker = '/image/upload/';
  if (!url.includes('res.cloudinary.com/') || !url.includes(marker)) {
    return url;
  }
  const idx = url.indexOf(marker);
  const after = url.slice(idx + marker.length);
  const firstSegment = after.split('/')[0] || '';

  // Avoid double-transforming if transformations are already present
  if (firstSegment.includes(',') || after.includes('f_auto') || after.includes('q_auto')) {
    return url;
  }

  return `${url.slice(0, idx + marker.length)}f_auto,q_auto,c_limit,w_${width}/${after}`;
};

// Helper for image URLs with intelligent product fallback & CDN optimization
export const getFullImageUrl = (path: string | undefined, nameOrSlug?: string, width = 900): string => {
  if (!path || path === 'undefined' || path === 'null' || path.trim() === '') {
    return getFallbackProductImage(nameOrSlug);
  }
  if (path.startsWith('http') || path.startsWith('blob:') || path.startsWith('data:')) {
    return optimizeCloudinaryUrl(path, width);
  }
  return `${SERVER_URL}${path.startsWith('/') ? path : `/${path}`}`;
};

export default api;
