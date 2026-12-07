-- ============================================================================
-- Venkat Vegetables Market — Supabase PostgreSQL Schema, RLS, RPC & Realtime
-- ============================================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES (extends auth.users)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  phone text,
  role text NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  default_address text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Helper to check admin role without recursive RLS evaluation
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- Automatically create a customer profile when a user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    NEW.raw_user_meta_data ->> 'phone',
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. CATEGORIES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name_en text NOT NULL,
  name_ta text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 3. VEGETABLES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.vegetables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  name_en text NOT NULL,
  name_ta text NOT NULL,
  price numeric(10,2) NOT NULL CHECK (price >= 0),
  unit text NOT NULL CHECK (unit IN ('kg', '500g', 'piece', 'bunch')),
  stock_qty int NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  image_url text,
  description_en text,
  description_ta text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vegetables_category ON public.vegetables(category_id);
CREATE INDEX IF NOT EXISTS idx_vegetables_active ON public.vegetables(is_active);

-- ----------------------------------------------------------------------------
-- 4. ORDERS & ORDER ITEMS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text UNIQUE NOT NULL,
  customer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  delivery_address text NOT NULL,
  payment_method text NOT NULL CHECK (payment_method IN ('COD', 'UPI')),
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed')),
  upi_reference text,
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'confirmed', 'packed', 'out_for_delivery', 'delivered', 'cancelled')
  ),
  subtotal numeric(10,2) NOT NULL CHECK (subtotal >= 0),
  delivery_fee numeric(10,2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  total_amount numeric(10,2) NOT NULL CHECK (total_amount >= 0),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_customer ON public.orders(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  vegetable_id uuid REFERENCES public.vegetables(id) ON DELETE SET NULL,
  vegetable_name_en text NOT NULL,
  vegetable_name_ta text NOT NULL,
  unit text NOT NULL,
  unit_price numeric(10,2) NOT NULL CHECK (unit_price >= 0),
  quantity int NOT NULL CHECK (quantity > 0),
  line_total numeric(10,2) NOT NULL CHECK (line_total >= 0)
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);

-- Updated-at timestamp trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_vegetables_updated_at ON public.vegetables;
CREATE TRIGGER trg_vegetables_updated_at BEFORE UPDATE ON public.vegetables
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. ATOMIC ORDER PLACEMENT RPC (validates stock & computes totals server-side)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.place_order(
  p_customer_name text,
  p_customer_phone text,
  p_delivery_address text,
  p_payment_method text,
  p_upi_reference text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_items jsonb DEFAULT '[]'::jsonb
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_item jsonb;
  v_veg public.vegetables%ROWTYPE;
  v_qty int;
  v_subtotal numeric(10,2) := 0;
  v_delivery_fee numeric(10,2) := 0;
  v_total numeric(10,2) := 0;
  v_order_number text;
  v_order public.orders%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to place an order';
  END IF;

  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Cart cannot be empty';
  END IF;

  IF p_payment_method NOT IN ('COD', 'UPI') THEN
    RAISE EXCEPTION 'Invalid payment method';
  END IF;

  -- First pass: lock rows, verify stock, calculate server-authoritative subtotal
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item ->> 'quantity')::int;
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Invalid item quantity';
    END IF;

    SELECT * INTO v_veg
    FROM public.vegetables
    WHERE id = (v_item ->> 'vegetable_id')::uuid
    FOR UPDATE;

    IF NOT FOUND OR NOT v_veg.is_active THEN
      RAISE EXCEPTION 'One or more selected vegetables are no longer available';
    END IF;

    IF v_veg.stock_qty < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for % (available: %)', v_veg.name_en, v_veg.stock_qty;
    END IF;

    v_subtotal := v_subtotal + (v_veg.price * v_qty);
  END LOOP;

  -- Free delivery for orders >= ₹299, else ₹25
  IF v_subtotal >= 299 THEN
    v_delivery_fee := 0;
  ELSE
    v_delivery_fee := 25;
  END IF;

  v_total := v_subtotal + v_delivery_fee;
  v_order_number := 'VVM-' || to_char(now(), 'YYYYMMDD') || '-' || lpad((floor(random() * 9000) + 1000)::text, 4, '0');

  INSERT INTO public.orders (
    order_number,
    customer_id,
    customer_name,
    customer_phone,
    delivery_address,
    payment_method,
    payment_status,
    upi_reference,
    status,
    subtotal,
    delivery_fee,
    total_amount,
    notes
  ) VALUES (
    v_order_number,
    v_user_id,
    trim(p_customer_name),
    trim(p_customer_phone),
    trim(p_delivery_address),
    p_payment_method,
    CASE WHEN p_payment_method = 'UPI' AND coalesce(trim(p_upi_reference), '') <> '' THEN 'paid' ELSE 'pending' END,
    NULLIF(trim(coalesce(p_upi_reference, '')), ''),
    'pending',
    v_subtotal,
    v_delivery_fee,
    v_total,
    NULLIF(trim(coalesce(p_notes, '')), '')
  )
  RETURNING * INTO v_order;

  -- Second pass: insert order items and deduct stock
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item ->> 'quantity')::int;
    SELECT * INTO v_veg
    FROM public.vegetables
    WHERE id = (v_item ->> 'vegetable_id')::uuid;

    INSERT INTO public.order_items (
      order_id,
      vegetable_id,
      vegetable_name_en,
      vegetable_name_ta,
      unit,
      unit_price,
      quantity,
      line_total
    ) VALUES (
      v_order.id,
      v_veg.id,
      v_veg.name_en,
      v_veg.name_ta,
      v_veg.unit,
      v_veg.price,
      v_qty,
      v_veg.price * v_qty
    );

    UPDATE public.vegetables
    SET stock_qty = stock_qty - v_qty
    WHERE id = v_veg.id;
  END LOOP;

  RETURN v_order;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vegetables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "Users can view own profile or admin can view all"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND role = (SELECT role FROM public.profiles WHERE id = auth.uid()));

-- Categories (public read, admin write)
CREATE POLICY "Public read categories"
  ON public.categories FOR SELECT
  USING (true);

CREATE POLICY "Admin manage categories"
  ON public.categories FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Vegetables (public read active, admin full access)
CREATE POLICY "Public read vegetables"
  ON public.vegetables FOR SELECT
  USING (is_active = true OR public.is_admin());

CREATE POLICY "Admin manage vegetables"
  ON public.vegetables FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Orders
CREATE POLICY "Customers read own orders and admin reads all"
  ON public.orders FOR SELECT
  USING (auth.uid() = customer_id OR public.is_admin());

CREATE POLICY "Customers create own orders"
  ON public.orders FOR INSERT
  WITH CHECK (auth.uid() = customer_id);

CREATE POLICY "Admin update orders"
  ON public.orders FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Order Items
CREATE POLICY "Customers read own order items and admin reads all"
  ON public.order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
        AND (o.customer_id = auth.uid() OR public.is_admin())
    )
  );

-- ----------------------------------------------------------------------------
-- 7. STORAGE BUCKET FOR VEGETABLE IMAGES
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('vegetable-images', 'vegetable-images', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read vegetable images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'vegetable-images');

CREATE POLICY "Admin upload vegetable images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'vegetable-images' AND public.is_admin());

CREATE POLICY "Admin update vegetable images"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'vegetable-images' AND public.is_admin());

CREATE POLICY "Admin delete vegetable images"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'vegetable-images' AND public.is_admin());

-- ----------------------------------------------------------------------------
-- 8. REALTIME PUBLICATION
-- ----------------------------------------------------------------------------
ALTER PUBLICATION supabase_realtime ADD TABLE public.vegetables, public.orders;
