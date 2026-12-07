import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createClient } from '@supabase/supabase-js';

const app = express();
const port = process.env.PORT || 5000;

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || '*',
  })
);
app.use(express.json());

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabaseAdmin =
  supabaseUrl && supabaseServiceKey
    ? createClient(supabaseUrl, supabaseServiceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
    : null;

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'Venkat Vegetables Market API',
    supabaseConfigured: Boolean(supabaseAdmin),
    timestamp: new Date().toISOString(),
  });
});

// Generate UPI deep-link intent for customer checkout
app.get('/api/upi-link', (req, res) => {
  const amount = Number(req.query.amount || 0);
  const orderNumber = String(req.query.order || 'VVM-ORDER');
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ error: 'Valid positive amount is required' });
  }

  const upiId = process.env.UPI_ID || 'venkatmarket@okaxis';
  const shopName = process.env.SHOP_NAME || 'Venkat Vegetables Market';
  const params = new URLSearchParams({
    pa: upiId,
    pn: shopName,
    tn: `Order ${orderNumber}`,
    am: amount.toFixed(2),
    cu: 'INR',
  });

  res.json({
    upiId,
    upiUri: `upi://pay?${params.toString()}`,
  });
});

// Optional server-verified order status webhook/update endpoint (requires admin Bearer JWT)
app.patch('/api/admin/orders/:id/status', async (req, res) => {
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Supabase service credentials not configured' });
  }

  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Missing Authorization Bearer token' });
  }

  const {
    data: { user },
    error: authError,
  } = await supabaseAdmin.auth.getUser(token);

  if (authError || !user) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profile?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin privileges required' });
  }

  const allowedStatuses = [
    'pending',
    'confirmed',
    'packed',
    'out_for_delivery',
    'delivered',
    'cancelled',
  ];
  const { status } = req.body;
  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid order status' });
  }

  const { data, error } = await supabaseAdmin
    .from('orders')
    .update({ status })
    .eq('id', req.params.id)
    .select()
    .single();

  if (error) {
    return res.status(400).json({ error: error.message });
  }

  return res.json({ order: data });
});

app.listen(port, () => {
  console.log(`Venkat Vegetables Market API listening on port ${port}`);
});
