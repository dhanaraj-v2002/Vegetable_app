import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Package, ChevronRight, Search, BellRing } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { formatINR, formatDateTime } from '../lib/formatters';

const STATUS_BADGE = {
  pending: 'bg-amber-100 text-amber-800',
  confirmed: 'bg-blue-100 text-blue-800',
  packed: 'bg-indigo-100 text-indigo-800',
  out_for_delivery: 'bg-purple-100 text-purple-800',
  delivered: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-red-100 text-red-800',
};

export default function OrdersPage() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [phoneSearch, setPhoneSearch] = useState(
    () => localStorage.getItem('vvm_guest_phone') || ''
  );
  const [statusNotice, setStatusNotice] = useState('');

  const fetchOrders = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let savedIds = [];
    try {
      savedIds = JSON.parse(localStorage.getItem('vvm_guest_orders') || '[]');
    } catch {
      savedIds = [];
    }

    const cleanPhone = phoneSearch.trim();
    if (!user && savedIds.length === 0 && !cleanPhone) {
      setOrders([]);
      setLoading(false);
      return;
    }

    let query = supabase
      .from('orders')
      .select('*, order_items(*)')
      .order('created_at', { ascending: false });

    if (user && cleanPhone) {
      query = query.or(`customer_id.eq.${user.id},customer_phone.eq.${cleanPhone}`);
    } else if (user) {
      query = query.eq('customer_id', user.id);
    } else if (cleanPhone && savedIds.length > 0) {
      query = query.or(`customer_phone.eq.${cleanPhone},id.in.(${savedIds.join(',')})`);
    } else if (cleanPhone) {
      query = query.eq('customer_phone', cleanPhone);
    } else {
      query = query.in('id', savedIds);
    }

    const { data } = await query;
    setOrders(data || []);
    setLoading(false);
  }, [user, phoneSearch]);

  useEffect(() => {
    fetchOrders();
    if (!supabase) return;

    const channel = supabase
      .channel('customer-orders-live')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders' },
        (payload) => {
          setOrders((prev) => {
            const matched = prev.find((o) => o.id === payload.new.id);
            if (matched && matched.status !== payload.new.status) {
              const label = t(`orders.statuses.${payload.new.status}`);
              setStatusNotice(`${payload.new.order_number}: ${label}`);
              if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                new Notification(`${t('brandName')} — ${payload.new.order_number}`, {
                  body: `${t('orders.statusUpdatedMsg')}: ${label}`,
                });
              }
            }
            return prev.map((o) =>
              o.id === payload.new.id ? { ...o, ...payload.new } : o
            );
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchOrders, t]);

  const handlePhoneLookup = (e) => {
    e.preventDefault();
    if (phoneSearch.trim()) {
      localStorage.setItem('vvm_guest_phone', phoneSearch.trim());
    }
    setLoading(true);
    fetchOrders();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-extrabold text-stone-900">{t('orders.historyTitle')}</h1>

        <form onSubmit={handlePhoneLookup} className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="tel"
              pattern="[0-9]{10}"
              placeholder={t('orders.phoneLookupPlaceholder')}
              value={phoneSearch}
              onChange={(e) => setPhoneSearch(e.target.value)}
              className="pl-9 pr-3 py-2 rounded-xl border border-stone-300 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold"
          >
            {t('orders.findOrders')}
          </button>
        </form>
      </div>

      {statusNotice && (
        <div className="p-3.5 rounded-2xl bg-brand-600 text-white text-sm font-bold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BellRing className="w-4 h-4 text-amber-300" />
            <span>{statusNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusNotice('')}
            className="text-xs px-2 py-1 rounded bg-white/20"
          >
            OK
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-stone-500">Loading...</div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center space-y-4">
          <Package className="w-12 h-12 text-stone-300 mx-auto" />
          <p className="text-stone-600 font-medium">{t('orders.noOrders')}</p>
          <Link
            to="/"
            className="inline-block px-5 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold"
          >
            {t('orders.continueShopping')}
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <Link
              key={order.id}
              to={`/orders/${order.id}`}
              className="block bg-white rounded-2xl border border-stone-200 p-5 hover:border-brand-400 hover:shadow-sm transition"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono font-bold text-stone-900">{order.order_number}</p>
                  <p className="text-xs text-stone-500 mt-0.5">
                    {formatDateTime(order.created_at, lang)}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      STATUS_BADGE[order.status] || 'bg-stone-100 text-stone-700'
                    }`}
                  >
                    {t(`orders.statuses.${order.status}`)}
                  </span>
                  <span className="font-extrabold text-stone-900">
                    {formatINR(order.total_amount)}
                  </span>
                  <ChevronRight className="w-4 h-4 text-stone-400" />
                </div>
              </div>

              {order.order_items?.length > 0 && (
                <p className="text-xs text-stone-500 mt-3 truncate">
                  {order.order_items
                    .map(
                      (i) =>
                        `${lang === 'ta' ? i.vegetable_name_ta : i.vegetable_name_en} × ${
                          i.quantity
                        }`
                    )
                    .join(', ')}
                </p>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
