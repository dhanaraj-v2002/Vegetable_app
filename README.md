# Venkat Vegetables Market — Full-Stack Application

A production-ready vegetable ordering, live inventory management, and home delivery tracking web application built with **React + Vite**, **Tailwind CSS**, **Supabase** (PostgreSQL, Auth, Realtime, Storage), **Lucide React**, and an optional **Node.js + Express** API (`server/`).

## Features

### Customer Application
- **Bilingual UI (English & தமிழ்)** with instant switching in the header and bilingual vegetable/category names.
- **Live Catalog**: Browse categories, search in English or Tamil, view prices in `₹` per unit (`kg`, `500g`, `piece`, `bunch`), and see real-time stock levels.
- **Cart & Checkout**: Persistent cart drawer with stock-capped quantity controls, automatic subtotal, free delivery threshold (`₹299+`), Cash on Delivery (COD), and UPI payment support (`upi://pay` deep link + optional UTR reference).
- **Atomic Stock-Safe Ordering**: Orders are placed via the `place_order` PostgreSQL RPC, which locks inventory rows, verifies stock, calculates totals server-side, and deducts stock atomically.
- **Order History & Live Tracking**: Customers can track order progression (`pending` → `confirmed` → `packed` → `out_for_delivery` → `delivered`) in real time via Supabase Realtime.

### Seller Admin Dashboard (`/admin`)
- **Role-Protected Admin Portal** (`/admin/login` and `/admin`).
- **Live KPIs**: Total Orders, Pending Orders, Completed Orders, Today's Sales (`₹`), and Total Vegetables.
- **Order Management**: Real-time order feed with one-click status updates.
- **Inventory Management**: Add, edit, and delete vegetables, upload product images to Supabase Storage (`vegetable-images` bucket), and quick-edit prices & stock inline.

---

## Setup Instructions

### 1. Supabase Setup
1. Create a new project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run `supabase/schema.sql`.
3. Run `supabase/seed.sql` to populate initial Tamil Nadu vegetable categories and produce.
4. Register your seller admin account through the app's `/register` page (or Supabase Auth dashboard), then promote that user to `admin` in the SQL Editor:
   ```sql
   UPDATE public.profiles
   SET role = 'admin'
   WHERE id = '<YOUR_ADMIN_USER_UUID>';
   ```

### 2. Frontend Setup
```bash
cp .env.example .env
# Fill in VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, and VITE_UPI_ID
npm install
npm run dev
```

### 3. Optional Express Backend (`server/`)
```bash
cd server
cp .env.example .env
# Fill in SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
npm install
npm run dev
```

### 4. Deploy to Vercel
1. Push this repository to GitHub.
2. Import the project in **Vercel** (`Framework Preset: Vite`).
3. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_UPI_ID`, and `VITE_SHOP_NAME` in Vercel Environment Variables.
4. `vercel.json` is pre-configured for SPA routing.
