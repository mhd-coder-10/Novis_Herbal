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

// Helper for product image fallbacks
export const getFallbackProductImage = (nameOrSlug?: string): string => {
  const s = (nameOrSlug || '').toLowerCase();
  if (s.includes('shampoo')) return '/images/products/shampoo.jpg';
  if (s.includes('oil')) return '/images/products/hair-oil.jpg';
  if (s.includes('combo') || s.includes('kit')) return '/images/products/combo.jpg';
  return '/images/placeholder.jpg';
};

// Helper for image URLs with intelligent product fallback
export const getFullImageUrl = (path: string | undefined, nameOrSlug?: string): string => {
  if (!path || path === 'undefined' || path === 'null' || path.trim() === '') {
    return getFallbackProductImage(nameOrSlug);
  }
  if (path.startsWith('http') || path.startsWith('blob:') || path.startsWith('data:')) return path;
  return `${SERVER_URL}${path.startsWith('/') ? path : `/${path}`}`;
};

export default api;
