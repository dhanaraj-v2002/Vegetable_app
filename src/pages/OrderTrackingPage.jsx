import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Radio, MapPin, Phone, Bell, BellRing } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useLanguage } from '../i18n/LanguageContext';
import { formatINR, formatDateTime } from '../lib/formatters';
import OrderStatusTracker from '../components/OrderStatusTracker';

function playStatusChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);
      gain.gain.setValueAtTime(0.16, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.32);
    });
  } catch {
    // Ignore audio errors prior to interaction
  }
}

export default function OrderTrackingPage() {
  const { id } = useParams();
  const { lang, t } = useLanguage();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusBanner, setStatusBanner] = useState('');
  const [alertsEnabled, setAlertsEnabled] = useState(
    () => typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );

  useEffect(() => {
    if (!supabase || !id) {
      setLoading(false);
      return;
    }

    async function loadOrder() {
      const { data } = await supabase
        .from('orders')
        .select('*, order_items(*)')
        .eq('id', id)
        .single();
      setOrder(data || null);
      setLoading(false);
    }

    loadOrder();

    const channel = supabase
      .channel(`order-track-${id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${id}` },
        (payload) => {
          const next = payload.new;
          setOrder((prev) => {
            if (prev && prev.status !== next.status) {
              const statusLabel = t(`orders.statuses.${next.status}`);
              setStatusBanner(statusLabel);
              playStatusChime();
              if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                new Notification(`${t('brandName')} — ${next.order_number}`, {
                  body: `${t('orders.statusUpdatedMsg')}: ${statusLabel}`,
                });
              }
            }
            return prev ? { ...prev, ...next } : next;
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, t]);

  const handleEnableAlerts = async () => {
    playStatusChime();
    if (typeof Notification !== 'undefined') {
      const perm = await Notification.requestPermission();
      setAlertsEnabled(perm === 'granted');
    } else {
      setAlertsEnabled(true);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center text-sm text-stone-500">
        Loading...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center">
        <p className="text-stone-600">Order not found.</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/orders"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('orders.historyTitle')}</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleEnableAlerts}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold transition ${
              alertsEnabled
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>
              {alertsEnabled ? t('orders.alertsEnabled') : t('orders.enableStatusAlerts')}
            </span>
          </button>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            {t('orders.realtimeActive')}
          </span>
        </div>
      </div>

      {statusBanner && (
        <div className="p-4 rounded-2xl bg-brand-600 text-white shadow-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-bold">
            <BellRing className="w-5 h-5 text-amber-300 shrink-0" />
            <span>
              {t('orders.statusUpdatedMsg')}: {statusBanner}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner('')}
            className="text-xs px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 font-semibold"
          >
            OK
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-4">
          <div>
            <h1 className="text-xl font-extrabold text-stone-900">{t('orders.trackingTitle')}</h1>
            <p className="font-mono text-sm font-bold text-brand-700 mt-1">
              {order.order_number}
            </p>
          </div>
          <div className="text-right text-xs text-stone-500">
            <p>{t('orders.placedOn')}</p>
            <p className="font-semibold text-stone-800">{formatDateTime(order.created_at, lang)}</p>
          </div>
        </div>

        <OrderStatusTracker status={order.status} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-stone-100 text-sm">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase text-stone-400">{t('orders.deliveryTo')}</p>
            <p className="font-semibold text-stone-900">{order.customer_name}</p>
            <p className="flex items-start gap-1.5 text-stone-600 text-xs">
              <MapPin className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
              <span>{order.delivery_address}</span>
            </p>
            <p className="flex items-center gap-1.5 text-stone-600 text-xs">
              <Phone className="w-3.5 h-3.5 text-brand-600 shrink-0" />
              <span>{order.customer_phone}</span>
            </p>
          </div>

          <div className="space-y-1 sm:text-right">
            <p className="text-xs font-bold uppercase text-stone-400">{t('checkout.paymentTitle')}</p>
            <p className="font-semibold text-stone-900">{order.payment_method}</p>
            {order.upi_reference && (
              <p className="text-xs text-stone-500 font-mono">UTR: {order.upi_reference}</p>
            )}
          </div>
        </div>

        {/* Items */}
        <div className="pt-4 border-t border-stone-100 space-y-3">
          <h2 className="font-bold text-sm text-stone-900">{t('orders.itemsTitle')}</h2>
          <div className="divide-y divide-stone-100">
            {order.order_items?.map((item) => (
              <div key={item.id} className="py-2.5 flex justify-between text-sm">
                <div>
                  <span className="font-medium text-stone-900">
                    {lang === 'ta' ? item.vegetable_name_ta : item.vegetable_name_en}
                  </span>
                  <span className="text-xs text-stone-500 ml-2">
                    ({item.quantity} × {formatINR(item.unit_price)} / {t(`units.${item.unit}`)})
                  </span>
                </div>
                <span className="font-semibold text-stone-900">{formatINR(item.line_total)}</span>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-stone-200 space-y-1 text-sm">
            <div className="flex justify-between text-stone-600">
              <span>{t('cart.subtotal')}</span>
              <span>{formatINR(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>{t('cart.deliveryFee')}</span>
              <span>
                {Number(order.delivery_fee) === 0 ? t('cart.free') : formatINR(order.delivery_fee)}
              </span>
            </div>
            <div className="flex justify-between font-extrabold text-base text-stone-900 pt-1">
              <span>{t('cart.total')}</span>
              <span>{formatINR(order.total_amount)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
