import { useCMSStore } from '../store/useCMSStore';
import { API_BASE_URL, SERVER_URL } from '../services/api';

/**
 * Centralized Application Configuration
 * 
 * 1. Environment variables from client/.env:
 *    - VITE_SERVER_URL (Backend API URL)
 *    - VITE_RAZORPAY_KEY_ID (Razorpay Key ID)
 *    - VITE_DEFAULT_TRACKING_PORTAL (India Post / Courier Tracking URL)
 * 
 * 2. Dynamic Business Data (Loaded directly from MongoDB CMS via GET /api/cms):
 *    - Store Name, Brand Tagline, Support Phone, Email, WhatsApp, Business Address, etc.
 *    - When the admin updates them in Admin Panel -> Settings, they immediately reflect here.
 */
export const appConfig = {
  // Backend Endpoints (Unified from single VITE_SERVER_URL)
  apiBaseUrl: API_BASE_URL,
  serverUrl: SERVER_URL,

  // Payment Gateway Keys
  razorpayKeyId: import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_novise_sample_key',

  // Brand & Identity (Dynamic from CMS Store Settings)
  get brandName(): string {
    const cms = useCMSStore.getState().cms;
    return cms?.storeSettings?.storeName || cms?.brandName || 'Novis Herbal';
  },
  get brandTagline(): string {
    const cms = useCMSStore.getState().cms;
    return cms?.tagline || 'Pure Botanical Hair Care & Scalp Restoration';
  },
  logoUrl: '/novise-logo-transparent.png',
  logoCreamUrl: '/novise-logo-cream.png',
  emblemUrl: '/novise-emblem.png',

  // Customer Care & Contact (Dynamic from Admin Panel Store Settings)
  get storeName(): string {
    return this.brandName;
  },

  get isFreeShippingEnabled(): boolean {
    const cms = useCMSStore.getState().cms;
    if (cms?.storeSettings?.isFreeShippingEnabled !== undefined) {
      return Boolean(cms.storeSettings.isFreeShippingEnabled);
    }
    return true; // Free shipping is enabled by default
  },

  get freeShippingThreshold(): number {
    const cms = useCMSStore.getState().cms;
    return cms?.storeSettings?.freeShippingThreshold !== undefined
      ? Number(cms.storeSettings.freeShippingThreshold)
      : 0;
  },

  get standardShippingFee(): number {
    if (this.isFreeShippingEnabled) return 0;
    const cms = useCMSStore.getState().cms;
    return cms?.storeSettings?.standardShippingFee !== undefined
      ? Number(cms.storeSettings.standardShippingFee)
      : 0;
  },

  get codFee(): number {
    const cms = useCMSStore.getState().cms;
    return cms?.storeSettings?.codFee !== undefined
      ? Number(cms.storeSettings.codFee)
      : 0;
  },

  get estimatedDeliveryText(): string {
    const cms = useCMSStore.getState().cms;
    return (
      cms?.storeSettings?.estimatedDeliveryText ||
      'Dispatched within 24h via India Post / Standard Courier'
    );
  },

  get gstNumber(): string {
    const cms = useCMSStore.getState().cms;
    return cms?.storeSettings?.gstNumber || '27AAAAA0000A1Z5';
  },

  get gstPercentage(): number {
    const cms = useCMSStore.getState().cms;
    return cms?.storeSettings?.gstPercentage !== undefined
      ? Number(cms.storeSettings.gstPercentage)
      : 5;
  },

  get currencySymbol(): string {
    const cms = useCMSStore.getState().cms;
    return cms?.storeSettings?.currencySymbol || '₹';
  },

  get orderSettings() {
    const cms = useCMSStore.getState().cms;
    return {
      allowCancellationAfterPacking: cms?.orderSettings?.allowCancellationAfterPacking ?? true,
      autoRestockOnCancellation: cms?.orderSettings?.autoRestockOnCancellation ?? true,
      autoManageStock: cms?.orderSettings?.autoManageStock ?? true,
      damagedReportWindowHours: cms?.orderSettings?.damagedReportWindowHours ?? 2,
      maxReportVideoMinutes: cms?.orderSettings?.maxReportVideoMinutes ?? 3
    };
  },

  get supportEmail(): string {
    const cms = useCMSStore.getState().cms;
    return (
      cms?.storeSettings?.supportEmail ||
      cms?.policies?.contactUs?.email ||
      'novisherbal@gmail.com'
    );
  },

  get supportPhone(): string {
    const cms = useCMSStore.getState().cms;
    return (
      cms?.storeSettings?.supportPhone ||
      cms?.policies?.contactUs?.phone ||
      '+91 89805 96225'
    );
  },

  get supportWhatsApp(): string {
    const cms = useCMSStore.getState().cms;
    return (
      cms?.storeSettings?.supportWhatsApp ||
      cms?.policies?.contactUs?.whatsapp ||
      this.supportPhone
    );
  },

  get storeAddress(): string {
    const cms = useCMSStore.getState().cms;
    return (
      cms?.storeSettings?.businessAddress ||
      cms?.policies?.contactUs?.address ||
      'Novise Herbal, Sidhpur, Gujarat, India'
    );
  },

  get defaultTrackingPortal(): string {
    return (
      import.meta.env.VITE_DEFAULT_TRACKING_PORTAL ||
      'https://www.indiapost.gov.in/'
    );
  },

  /**
   * Resolves a safe tracking portal URL, replacing legacy/broken URLs
   * (such as track.novise.in or old India Post SharePoint links) with
   * the configured VITE_DEFAULT_TRACKING_PORTAL from frontend .env.
   */
  resolveTrackingUrl(trackingUrl?: string, courierName?: string): string {
    const raw = (trackingUrl || '').trim();
    const courier = (courierName || '').trim().toLowerCase();

    const isLegacyOrInvalid =
      !raw ||
      raw.includes('track.novise.in') ||
      raw.includes('_layouts/15') ||
      raw.includes('/VAS/Pages/') ||
      !raw.startsWith('http');

    if (
      isLegacyOrInvalid ||
      !courier ||
      courier.includes('india post') ||
      courier.includes('speed post') ||
      raw.includes('indiapost.gov.in')
    ) {
      return this.defaultTrackingPortal;
    }

    return raw;
  },

/**
 * Helper to generate a direct WhatsApp click-to-chat URL
 */
getWhatsAppLink(message = 'Hello Novis Herbal Support, I have come via your Novis Herbal website.') {
  let digits = (this.supportWhatsApp).replace(/[^0-9]/g, '');
  if (digits.length === 10) {
    digits = `91${digits}`;
  } else if (digits.length > 10 && !digits.startsWith('91')) {
    digits = `91${digits.slice(-10)}`;
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
},

/**
 * Helper to open Google Gmail web compose interface directly in browser
 */
getGmailLink(subject = 'Customer Inquiry - Novis Herbal', body = '') {
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(this.supportEmail)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
},

/**
 * Helper to generate mailto link (fallback)
 */
getMailtoLink(subject = 'Customer Inquiry - Novis Herbal') {
  return this.getGmailLink(subject);
},

/**
 * Helper to generate tel: link
 */
getTelLink() {
  let digits = (this.supportPhone || '8980596225').replace(/[^0-9]/g, '');
  if (digits.length === 10) {
    digits = `+91${digits}`;
  } else if (digits.startsWith('91')) {
    digits = `+${digits}`;
  } else {
    digits = `+91${digits.slice(-10)}`;
  }
  return `tel:${digits}`;
},

  /**
   * Clean formatted phone string for public display (+91 XXXXX XXXXX)
   */
  get formattedPhone(): string {
  const digits = (this.supportPhone || '8980596225').replace(/[^0-9]/g, '').slice(-10);
  return digits.length === 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : (this.supportPhone || '+91 89805 96225');
},

  /**
   * Clean formatted WhatsApp string for public display (+91 XXXXX XXXXX)
   */
  get formattedWhatsApp(): string {
  const digits = (this.supportWhatsApp || '8980596225').replace(/[^0-9]/g, '').slice(-10);
  return digits.length === 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : (this.supportWhatsApp || '+91 89805 96225');
}
};
