# Novis Herbal — Premium Single-Vendor E-Commerce Platform

A production-ready, ultra-premium D2C Hair Care E-Commerce Web Application built with **React, Vite, TypeScript, Tailwind CSS, Node.js, Express, MongoDB Atlas, India Post / Courier Logistics Tracking, and WhatsApp Customer Alerts**.

---

## 🌟 Key Features Implemented

### 1. Public Customer Storefront
- **Luxury Botanical Aesthetic:** Forest emerald `#0B3B24`, champagne gold accents, Playfair Display typography, micro-interactions, and glassmorphism.
- **Dynamic Announcement Bar:** Real-time editable promotional alerts from Admin CMS.
- **Dynamic Hero Slider:** Managed via CMS with custom CTAs, badges, and images.
- **Hero Product Catalog:**
  1. **Novise Ayurvedic Hair Growth Oil (200 ML):** MRP ₹799 | Selling Price ₹399 (50% OFF)
  2. **Novise Anti-Dandruff & Clarifying Shampoo (250 ML):** MRP ₹599 | Selling Price ₹350 (41% OFF)
  3. **Novise Hair Regrowth & Anti-Dandruff Combo Pack:** MRP ₹1399 | Selling Price ₹599 (57% OFF - Save ₹800!)
- **Product Detail Page:**
  - Multi-image interactive gallery thumbnail selector with zoom.
  - Active botanical ingredients breakdown & how-to-use rituals.
  - Pincode delivery estimator & Cash on Delivery serviceability checker.
  - Customer review submission & rating breakdown.
- **Slide-out Cart Drawer:**
  - Free Express Shipping progress indicator (Free above ₹499).
  - Smart Combo Upsell banner ("Upgrade to Combo & Save ₹800").
  - Instant coupon validation (`NOVISE10`, `FIRST50`).
- **Complete Checkout Flow:**
  - Address validator with pincode and Indian states.
  - Dual payment modes: **Razorpay Online Payments (UPI, Cards, Netbanking)** and **Cash on Delivery (COD)**.
  - Server-side price tampering protection and real-time inventory decrement.
- **Consignment Tracking & My Orders:**
  - View order details, status timeline, courier partner (e.g. India Post), and consignment tracking number with 1-click copy & direct portal link.
- **WhatsApp Dispatch Alerts:**
  - Direct 1-click WhatsApp customer dispatch notification with tracking details.

---

### 2. Powerful Owner / Admin Control Panel
Access URL: `http://localhost:5173/` ➔ Click **Admin Portal** or navigate directly.
- **Default Master Admin Credentials:**
  - **Email:** `admin@novise.in`
  - **Password:** `Admin@Novise2026`
- **Dashboard & Analytics:**
  - Real-time revenue tracked, total orders, pending shipments, inventory health, and payment method split (COD vs Online).
- **Product & Inventory Management:**
  - Add, edit, delete, publish/unpublish products.
  - Full control over MRP, selling price, stock quantities, weight/dimensions for courier calculations, and image galleries.
  - Safety rule: If a product is linked to past orders, it is safely archived instead of hard-deleted.
- **Orders & Courier Fulfillment:**
  - Filter orders by status (`PLACED`, `CONFIRMED`, `PACKED`, `DISPATCHED`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`).
  - Progress order lifecycle: Confirm ➔ Mark Packed ➔ **Add Courier Consignment ID (India Post, Delhivery, etc.)** ➔ 1-Click WhatsApp Customer Alert.
  - Generate & Print Shipping Labels and GST Tax Invoices.
  - **Audited Manual Overrides:** Change order/delivery status with mandatory audit log reason.
  - **Automatic Payment & Refund Sync:** Marking an order refunded automatically syncs payment and refund statuses.
- **Dynamic CMS Manager:**
  - Edit homepage banners and sliders without touching code.
  - Edit announcement bar text and visibility.
  - Update policy pages (About Us, Shipping, Refund & Cancellation, Privacy Policy, Terms).
  - Update contact information and social links.
- **Coupons & Promotions:**
  - Create percentage (%) or flat (₹) discount codes with min order limit and max discount cap.
- **Customer Reviews :**
  - Moderate and approve/hide customer reviews.

---

## 🚀 How to Run the Project

### Prerequisites
- **Node.js** `v18+` & **npm**
- **MongoDB Atlas** database cluster
- **Cloudinary** account (for product & complaint media assets)
- **Razorpay** account (Test or Live keys)
- **Brevo** API key (recommended for transactional emails in production) or **Gmail App Password** (local SMTP fallback)

### 1. Clone & Setup Backend Server (`server/`)
```bash
cd server
npm install
```
Create `server/.env` (refer to the Backend Environment Variables section below or copy from `server/.env.example`), then run:
```bash
# Optional: Seed initial Admin, Products, CMS & Coupons
npm run seed

# Optional: Restore default Super Admin account if needed
npm run restore-admin

# Start Backend in Development mode (nodemon)
npm run dev

# Or start Backend in Production mode
npm start
```
Backend runs at: `http://localhost:5000` (API Base: `http://localhost:5000/api`)

### 2. Setup & Run Frontend Client (`client/`)
Open a new terminal window:
```bash
cd client
npm install
```
Create `client/.env` (refer to the Frontend Environment Variables section below), then run:
```bash
# Start Frontend Development Server (Vite)
npm run dev

# Build for Production (TypeScript check + Vite bundle)
npm run build
```
Frontend runs at: `http://localhost:5173`

---

## 🔐 Environment Variables

> **Note:** Never commit real `.env` files to GitHub. Keep real keys only in local `.env` files and your hosting dashboards (**Render** for backend, **Vercel** for frontend).

### 1. Backend (`server/.env` & Render Environment)

```env
# --- SERVER & CORS ---
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# --- DATABASE CONFIGURATION ---
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/novise_db?retryWrites=true&w=majority

# --- AUTHENTICATION & SECURITY ---
JWT_SECRET=<your_secure_jwt_secret_key>
JWT_EXPIRES_IN=7d

# --- DEFAULT SUPER ADMIN CREDENTIALS ---
ADMIN_NAME=Novise Founder
ADMIN_EMAIL=admin@novise.in
ADMIN_PASSWORD=<your_secure_admin_password>

# --- RAZORPAY PAYMENT GATEWAY ---
RAZORPAY_KEY_ID=<your_razorpay_key_id>
RAZORPAY_KEY_SECRET=<your_razorpay_key_secret>

# --- COURIER & LOGISTICS (India Post / Courier Portals) ---
DEFAULT_COURIER_NAME="India Post"
DEFAULT_TRACKING_PORTAL="https://www.indiapost.gov.in/"

# --- TRANSACTIONAL EMAIL (Brevo API Primary + Nodemailer SMTP Fallback) ---
BREVO_API_KEY=<your_brevo_v3_api_key>
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=<your_verified_sender_email@gmail.com>
SMTP_PASS=<your_16_char_gmail_app_password>
EMAIL_FROM="Novise Herbal <your_verified_sender_email@gmail.com>"

# --- CLOUDINARY MEDIA ASSETS ---
CLOUDINARY_CLOUD_NAME=<your_cloudinary_cloud_name>
CLOUDINARY_API_KEY=<your_cloudinary_api_key>
CLOUDINARY_API_SECRET=<your_cloudinary_api_secret>
CLOUDINARY_FOLDER=NOVISE_HERBAL
```

**Production (Render) Notes:**
- Set `NODE_ENV=production`
- Set `CLIENT_URL=https://novis-herbal.vercel.app` *(exact frontend origin without trailing slash)*
- `BREVO_API_KEY` sends OTP, Order Confirmation, Cancellation, Admin Alert, and Dispatch emails over HTTPS (recommended on Render where SMTP ports are restricted), while `EMAIL_FROM` must match your Brevo-verified sender email.

---

### 2. Frontend (`client/.env` & Vercel Environment)

```env
# --- BACKEND SERVER URL (Single unified URL; /api is appended automatically) ---
VITE_SERVER_URL=http://localhost:5000

# --- RAZORPAY FRONTEND CHECKOUT KEY ---
VITE_RAZORPAY_KEY_ID=<your_razorpay_key_id>

# --- DEFAULT COURIER TRACKING PORTAL ---
VITE_DEFAULT_TRACKING_PORTAL=https://www.indiapost.gov.in/
```

**Production (Vercel) Notes:**
- Root Directory: `client` | Framework Preset: `Vite` | Build Command: `npm run build` | Output Directory: `dist`
- Set `VITE_SERVER_URL=https://novis-herbal-api.onrender.com` *(your live Render backend URL)*
- Store Name, Brand Tagline, Support Email, Phone, WhatsApp, Business Address, GST, and Shipping rules are dynamically fetched from MongoDB (`CMS`) and edited directly via **Admin Panel → Settings** (not stored in frontend `.env`).
