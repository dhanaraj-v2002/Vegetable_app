import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, Truck, ArrowRight, Bell } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useLanguage } from '../i18n/LanguageContext';
import { formatINR } from '../lib/formatters';

export default function OrderConfirmationPage() {
  const { id } = useParams();
  const location = useLocation();
  const { t } = useLanguage();
  const [order, setOrder] = useState(location.state?.order || null);
  const [alertsEnabled, setAlertsEnabled] = useState(
    () => typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );

  useEffect(() => {
    if (order || !supabase || !id) return;
    supabase
      .from('orders')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data }) => {
        if (data) setOrder(data);
      });
  }, [id, order]);

  const handleEnableAlerts = async () => {
    if (typeof Notification !== 'undefined') {
      const perm = await Notification.requestPermission();
      setAlertsEnabled(perm === 'granted');
    } else {
      setAlertsEnabled(true);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-14">
      <div className="bg-white rounded-3xl border border-stone-200 shadow-sm p-8 text-center space-y-5">
        <div className="w-16 h-16 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-9 h-9" />
        </div>

        <div className="space-y-2">
          <span className="inline-block px-3 py-1 rounded-full bg-brand-50 text-brand-700 text-xs font-bold">
            {t('orders.confirmationBadge')}
          </span>
          <h1 className="text-2xl font-extrabold text-stone-900">
            {t('orders.confirmationTitle')}
          </h1>
        </div>

        {order && (
          <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 text-sm space-y-2 text-left">
            <div className="flex justify-between">
              <span className="text-stone-500">{t('orders.orderNumber')}</span>
              <span className="font-mono font-bold text-stone-900">{order.order_number}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">{t('checkout.paymentTitle')}</span>
              <span className="font-semibold text-stone-900">{order.payment_method}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">{t('cart.total')}</span>
              <span className="font-bold text-brand-700">{formatINR(order.total_amount)}</span>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleEnableAlerts}
          className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold transition ${
            alertsEnabled
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>
            {alertsEnabled ? t('orders.alertsEnabled') : t('orders.enableStatusAlerts')}
          </span>
        </button>

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <Link
            to={`/orders/${id}`}
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition"
          >
            <Truck className="w-4 h-4" />
            <span>{t('orders.trackOrder')}</span>
          </Link>
          <Link
            to="/"
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-stone-300 text-stone-700 hover:bg-stone-50 text-sm font-semibold transition"
          >
            <span>{t('orders.continueShopping')}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
