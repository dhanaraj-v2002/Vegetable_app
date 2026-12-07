import { useEffect, useState, useMemo, useCallback } from 'react';
import {
  ShoppingBag,
  Clock,
  CheckCircle2,
  IndianRupee,
  Sprout,
  Plus,
  Pencil,
  Trash2,
  Upload,
  X,
  Save,
  Bell,
  BellRing,
  Calendar,
  Download,
  MessageSquareText,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useLanguage } from '../i18n/LanguageContext';
import { formatINR, formatDateTime } from '../lib/formatters';

const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'packed',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

const EMPTY_FORM = {
  id: null,
  name_en: '',
  name_ta: '',
  category_id: '',
  price: '',
  unit: 'kg',
  stock_qty: '',
  image_url: '',
  description_en: '',
  description_ta: '',
  is_active: true,
};

function getLocalDateKey(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function playNotificationChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.18, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.36);
    });
  } catch {
    // Audio playback may be blocked prior to user interaction
  }
}

export default function AdminDashboardPage() {
  const { lang, t } = useLanguage();
  const [activeTab, setActiveTab] = useState('orders');
  const [orders, setOrders] = useState([]);
  const [vegetables, setVegetables] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Daily order filter ('today' | 'yesterday' | 'all' | 'YYYY-MM-DD')
  const [dateFilter, setDateFilter] = useState(() => getLocalDateKey());

  // Live notification banner + browser permission
  const [newOrderAlert, setNewOrderAlert] = useState(null);
  const [alertsEnabled, setAlertsEnabled] = useState(
    () => typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );

  // Modal state for Add / Edit Vegetable
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Quick inline edits map: { [vegId]: { price, stock_qty } }
  const [quickEdits, setQuickEdits] = useState({});

  const fetchAll = useCallback(async () => {
    if (!supabase) return;
    const [{ data: ordData }, { data: vegData }, { data: catData }] = await Promise.all([
      supabase
        .from('orders')
        .select('*, order_items(*)')
        .order('created_at', { ascending: false }),
      supabase.from('vegetables').select('*').order('name_en', { ascending: true }),
      supabase.from('categories').select('*').order('sort_order', { ascending: true }),
    ]);
    setOrders(ordData || []);
    setVegetables(vegData || []);
    setCategories(catData || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchAll();
    if (!supabase) return;

    const channel = supabase
      .channel('admin-realtime-dashboard')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'orders' },
        (payload) => {
          const newOrd = payload.new;
          setNewOrderAlert(newOrd);
          playNotificationChime();
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification('Venkat Vegetables Market — New Order!', {
              body: `${newOrd.order_number} • ${newOrd.customer_name} • ${formatINR(
                newOrd.total_amount
              )}`,
            });
          }
          fetchAll();
        }
      )
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders' }, fetchAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vegetables' }, fetchAll)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchAll]);

  const handleEnableNotifications = async () => {
    playNotificationChime();
    if (typeof Notification !== 'undefined') {
      const perm = await Notification.requestPermission();
      setAlertsEnabled(perm === 'granted');
    } else {
      setAlertsEnabled(true);
    }
  };

  const todayKey = getLocalDateKey();
  const yesterdayKey = getLocalDateKey(new Date(Date.now() - 86400000));

  const metrics = useMemo(() => {
    const totalOrders = orders.length;
    const pendingOrders = orders.filter((o) => o.status === 'pending').length;
    const completedOrders = orders.filter((o) => o.status === 'delivered').length;
    const dailySales = orders
      .filter(
        (o) =>
          o.status !== 'cancelled' &&
          o.created_at &&
          getLocalDateKey(new Date(o.created_at)) === todayKey
      )
      .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

    return {
      totalOrders,
      pendingOrders,
      completedOrders,
      dailySales,
      totalVegetables: vegetables.length,
    };
  }, [orders, vegetables, todayKey]);

  const filteredOrders = useMemo(() => {
    if (dateFilter === 'all') return orders;
    return orders.filter(
      (o) => o.created_at && getLocalDateKey(new Date(o.created_at)) === dateFilter
    );
  }, [orders, dateFilter]);

  const daySummary = useMemo(() => {
    const valid = filteredOrders.filter((o) => o.status !== 'cancelled');
    return {
      count: filteredOrders.length,
      revenue: valid.reduce((s, o) => s + Number(o.total_amount || 0), 0),
      cod: valid
        .filter((o) => o.payment_method === 'COD')
        .reduce((s, o) => s + Number(o.total_amount || 0), 0),
      upi: valid
        .filter((o) => o.payment_method === 'UPI')
        .reduce((s, o) => s + Number(o.total_amount || 0), 0),
    };
  }, [filteredOrders]);

  const handleExportDayCsv = () => {
    const headers = [
      'Order Number',
      'Date',
      'Customer Name',
      'Mobile',
      'Address',
      'Delivery Instructions',
      'Items',
      'Payment Method',
      'UTR',
      'Status',
      'Total (INR)',
    ];
    const rows = filteredOrders.map((o) => [
      o.order_number,
      new Date(o.created_at).toLocaleString('en-IN'),
      o.customer_name,
      o.customer_phone,
      o.delivery_address,
      o.notes || '',
      (o.order_items || [])
        .map((i) => `${i.vegetable_name_en} x ${i.quantity}`)
        .join('; '),
      o.payment_method,
      o.upi_reference || '',
      o.status,
      o.total_amount,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `venkat-orders-${dateFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOrderStatusChange = async (orderId, newStatus) => {
    if (!supabase) return;
    const { error } = await supabase
      .from('orders')
      .update({ status: newStatus })
      .eq('id', orderId);
    if (error) {
      alert(error.message);
    } else {
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
      );
    }
  };

  const openAddModal = () => {
    setForm({
      ...EMPTY_FORM,
      category_id: categories[0]?.id || '',
    });
    setFeedback('');
    setModalOpen(true);
  };

  const openEditModal = (veg) => {
    setForm({
      id: veg.id,
      name_en: veg.name_en,
      name_ta: veg.name_ta,
      category_id: veg.category_id || '',
      price: String(veg.price),
      unit: veg.unit,
      stock_qty: String(veg.stock_qty),
      image_url: veg.image_url || '',
      description_en: veg.description_en || '',
      description_ta: veg.description_ta || '',
      is_active: veg.is_active,
    });
    setFeedback('');
    setModalOpen(true);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !supabase) return;

    setUploading(true);
    setFeedback('');
    try {
      const ext = file.name.split('.').pop();
      const filePath = `veg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from('vegetable-images')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from('vegetable-images')
        .getPublicUrl(filePath);

      setForm((prev) => ({ ...prev, image_url: data.publicUrl }));
    } catch (err) {
      setFeedback(err.message || 'Image upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveVegetable = async (e) => {
    e.preventDefault();
    if (!supabase) return;

    setSaving(true);
    setFeedback('');
    try {
      const payload = {
        name_en: form.name_en.trim(),
        name_ta: form.name_ta.trim(),
        category_id: form.category_id || null,
        price: Number(form.price),
        unit: form.unit,
        stock_qty: parseInt(form.stock_qty, 10) || 0,
        image_url: form.image_url.trim() || null,
        description_en: form.description_en.trim() || null,
        description_ta: form.description_ta.trim() || null,
        is_active: form.is_active,
      };

      if (form.id) {
        const { error } = await supabase
          .from('vegetables')
          .update(payload)
          .eq('id', form.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('vegetables').insert(payload);
        if (error) throw error;
      }

      setModalOpen(false);
      await fetchAll();
    } catch (err) {
      setFeedback(err.message || 'Failed to save vegetable');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteVegetable = async (veg) => {
    if (!supabase) return;
    const label = lang === 'ta' ? veg.name_ta : veg.name_en;
    if (!window.confirm(t('admin.deleteConfirm', { name: label }))) return;

    const { error } = await supabase.from('vegetables').delete().eq('id', veg.id);
    if (error) alert(error.message);
    else await fetchAll();
  };

  const handleQuickFieldChange = (veg, field, value) => {
    setQuickEdits((prev) => ({
      ...prev,
      [veg.id]: {
        price: prev[veg.id]?.price ?? String(veg.price),
        stock_qty: prev[veg.id]?.stock_qty ?? String(veg.stock_qty),
        [field]: value,
      },
    }));
  };

  const handleQuickSave = async (vegId) => {
    const edit = quickEdits[vegId];
    if (!edit || !supabase) return;

    const { error } = await supabase
      .from('vegetables')
      .update({
        price: Number(edit.price),
        stock_qty: parseInt(edit.stock_qty, 10) || 0,
      })
      .eq('id', vegId);

    if (error) {
      alert(error.message);
    } else {
      setQuickEdits((prev) => {
        const copy = { ...prev };
        delete copy[vegId];
        return copy;
      });
      await fetchAll();
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Live New Order Banner */}
      {newOrderAlert && (
        <div className="p-4 rounded-2xl bg-brand-600 text-white shadow-lg flex flex-wrap items-center justify-between gap-3 animate-pulse">
          <div className="flex items-center gap-3">
            <BellRing className="w-6 h-6 text-amber-300 shrink-0" />
            <div>
              <p className="font-bold text-sm">
                {t('admin.newOrderBanner', {
                  orderNumber: newOrderAlert.order_number,
                  amount: formatINR(newOrderAlert.total_amount),
                })}
              </p>
              <p className="text-xs text-brand-100">
                {newOrderAlert.customer_name} • {newOrderAlert.customer_phone}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setNewOrderAlert(null)}
            className="px-3 py-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-xs font-bold"
          >
            {t('admin.dismiss')}
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900">
            {t('admin.title')}
          </h1>
          <p className="text-sm text-stone-500 mt-0.5">{t('admin.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleEnableNotifications}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition ${
              alertsEnabled
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-50'
            }`}
          >
            <Bell className="w-4 h-4" />
            <span>{alertsEnabled ? t('admin.alertsEnabled') : t('admin.enableAlerts')}</span>
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>{t('admin.addVegetable')}</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          icon={ShoppingBag}
          label={t('admin.totalOrders')}
          value={metrics.totalOrders}
          color="bg-blue-50 text-blue-700"
        />
        <StatCard
          icon={Clock}
          label={t('admin.pendingOrders')}
          value={metrics.pendingOrders}
          color="bg-amber-50 text-amber-700"
        />
        <StatCard
          icon={CheckCircle2}
          label={t('admin.completedOrders')}
          value={metrics.completedOrders}
          color="bg-emerald-50 text-emerald-700"
        />
        <StatCard
          icon={IndianRupee}
          label={t('admin.dailySales')}
          value={formatINR(metrics.dailySales)}
          color="bg-purple-50 text-purple-700"
        />
        <StatCard
          icon={Sprout}
          label={t('admin.totalVegetables')}
          value={metrics.totalVegetables}
          color="bg-brand-50 text-brand-700"
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-stone-200">
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`px-4 py-2.5 text-sm font-bold border-b-2 transition ${
            activeTab === 'orders'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          {t('admin.overviewTab')} ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('inventory')}
          className={`px-4 py-2.5 text-sm font-bold border-b-2 transition ${
            activeTab === 'inventory'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          {t('admin.inventoryTab')} ({vegetables.length})
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-stone-500">Loading...</div>
      ) : activeTab === 'orders' ? (
        <div className="space-y-4">
          {/* Daily Filter & Summary Bar */}
          <div className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDateFilter(todayKey)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  dateFilter === todayKey
                    ? 'bg-brand-600 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                {t('admin.filterToday')}
              </button>
              <button
                type="button"
                onClick={() => setDateFilter(yesterdayKey)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  dateFilter === yesterdayKey
                    ? 'bg-brand-600 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                {t('admin.filterYesterday')}
              </button>
              <button
                type="button"
                onClick={() => setDateFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  dateFilter === 'all'
                    ? 'bg-brand-600 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                {t('admin.filterAll')}
              </button>
              <div className="relative inline-flex items-center">
                <Calendar className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 pointer-events-none" />
                <input
                  type="date"
                  value={dateFilter === 'all' ? '' : dateFilter}
                  onChange={(e) => setDateFilter(e.target.value || 'all')}
                  className="pl-8 pr-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-semibold text-stone-700"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span>
                <strong className="text-stone-900">{daySummary.count}</strong>{' '}
                <span className="text-stone-500">{t('admin.daySummaryOrders')}</span>
              </span>
              <span>
                <strong className="text-brand-700">{formatINR(daySummary.revenue)}</strong>{' '}
                <span className="text-stone-500">{t('admin.daySummaryRevenue')}</span>
              </span>
              <span className="text-stone-500">
                {t('admin.daySummaryCod')}: <strong>{formatINR(daySummary.cod)}</strong> •{' '}
                {t('admin.daySummaryUpi')}: <strong>{formatINR(daySummary.upi)}</strong>
              </span>
              <button
                type="button"
                onClick={handleExportDayCsv}
                disabled={filteredOrders.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 disabled:opacity-40 text-white font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('admin.exportCsv')}</span>
              </button>
            </div>
          </div>

          {/* Orders List */}
          {filteredOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-stone-500">
              {t('admin.noOrdersYet')}
            </div>
          ) : (
            filteredOrders.map((order) => (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-stone-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono font-bold text-stone-900">
                      {order.order_number}
                    </span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 font-semibold">
                      {order.payment_method}
                      {order.upi_reference ? ` • UTR: ${order.upi_reference}` : ''}
                    </span>
                    <span className="text-xs text-stone-400">
                      {formatDateTime(order.created_at, lang)}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-stone-800">
                    {order.customer_name} • {order.customer_phone}
                  </p>
                  <p className="text-xs text-stone-500">{order.delivery_address}</p>

                  {order.notes && (
                    <div className="inline-flex items-start gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 mt-1">
                      <MessageSquareText className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>{t('admin.deliveryNote')}:</strong> {order.notes}
                      </span>
                    </div>
                  )}

                  <p className="text-xs text-stone-600 pt-1">
                    {order.order_items
                      ?.map(
                        (i) =>
                          `${lang === 'ta' ? i.vegetable_name_ta : i.vegetable_name_en} × ${
                            i.quantity
                          }`
                      )
                      .join(', ')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="text-right">
                    <p className="text-xs text-stone-400">{t('cart.total')}</p>
                    <p className="font-extrabold text-lg text-stone-900">
                      {formatINR(order.total_amount)}
                    </p>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-stone-400 mb-1">
                      {t('admin.updateStatus')}
                    </label>
                    <select
                      value={order.status}
                      onChange={(e) => handleOrderStatusChange(order.id, e.target.value)}
                      className="px-3 py-2 rounded-xl border border-stone-300 bg-stone-50 text-xs font-bold text-stone-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {t(`orders.statuses.${s}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        /* Inventory Management Table */
        <div className="bg-white rounded-2xl border border-stone-200 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 text-xs font-bold uppercase text-stone-500">
                <th className="py-3.5 px-4">Vegetable</th>
                <th className="py-3.5 px-4">{t('admin.unit')}</th>
                <th className="py-3.5 px-4">{t('admin.price')}</th>
                <th className="py-3.5 px-4">{t('admin.stockQty')}</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-sm">
              {vegetables.map((veg) => {
                const edit = quickEdits[veg.id];
                const priceVal = edit ? edit.price : String(veg.price);
                const stockVal = edit ? edit.stock_qty : String(veg.stock_qty);

                return (
                  <tr key={veg.id} className="hover:bg-stone-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={
                            veg.image_url ||
                            'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=120&q=60'
                          }
                          alt={veg.name_en}
                          className="w-11 h-11 rounded-lg object-cover bg-stone-100 shrink-0"
                        />
                        <div>
                          <p className="font-bold text-stone-900">{veg.name_en}</p>
                          <p className="text-xs text-stone-500">{veg.name_ta}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-stone-600 font-medium">
                      {t(`units.${veg.unit}`)}
                    </td>
                    <td className="py-3 px-4">
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={priceVal}
                        onChange={(e) =>
                          handleQuickFieldChange(veg, 'price', e.target.value)
                        }
                        className="w-24 px-2.5 py-1.5 rounded-lg border border-stone-300 text-sm font-semibold"
                      />
                    </td>
                    <td className="py-3 px-4">
                      <input
                        type="number"
                        min="0"
                        value={stockVal}
                        onChange={(e) =>
                          handleQuickFieldChange(veg, 'stock_qty', e.target.value)
                        }
                        className="w-20 px-2.5 py-1.5 rounded-lg border border-stone-300 text-sm font-semibold"
                      />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {edit && (
                          <button
                            type="button"
                            onClick={() => handleQuickSave(veg.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>Save</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(veg)}
                          className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                          aria-label="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVegetable(veg)}
                          className="p-2 rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-600"
                          aria-label="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-lg text-stone-900">
                {form.id ? t('admin.editVegetable') : t('admin.addVegetable')}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {feedback && (
              <div className="p-3 rounded-xl bg-red-50 text-red-700 text-xs font-medium">
                {feedback}
              </div>
            )}

            <form onSubmit={handleSaveVegetable} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    {t('admin.nameEn')}
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name_en}
                    onChange={(e) => setForm({ ...form, name_en: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    {t('admin.nameTa')}
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name_ta}
                    onChange={(e) => setForm({ ...form, name_ta: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    {t('admin.price')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    {t('admin.unit')}
                  </label>
                  <select
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white"
                  >
                    <option value="kg">kg</option>
                    <option value="500g">500g</option>
                    <option value="piece">piece</option>
                    <option value="bunch">bunch</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    {t('admin.stockQty')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.stock_qty}
                    onChange={(e) => setForm({ ...form, stock_qty: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  {t('admin.category')}
                </label>
                <select
                  value={form.category_id}
                  onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name_en} ({c.name_ta})
                    </option>
                  ))}
                </select>
              </div>

              {/* Image Upload */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-stone-700">
                  {t('admin.uploadImage')}
                </label>
                <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed border-stone-300 hover:border-brand-500 cursor-pointer text-xs font-semibold text-stone-600">
                  <Upload className="w-4 h-4 text-brand-600" />
                  <span>{uploading ? 'Uploading...' : t('admin.uploadImage')}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
                <input
                  type="url"
                  placeholder={t('admin.imageUrlLabel')}
                  value={form.image_url}
                  onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-stone-300 text-sm font-semibold text-stone-700"
                >
                  {t('admin.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-semibold"
                >
                  {saving ? t('admin.saving') : t('admin.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-4 flex items-center gap-3.5 shadow-sm">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-stone-500 truncate">{label}</p>
        <p className="text-xl font-extrabold text-stone-900">{value}</p>
      </div>
    </div>
  );
}
