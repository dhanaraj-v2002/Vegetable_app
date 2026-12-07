import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Banknote, Smartphone, ExternalLink, ShoppingBag, Copy, Check } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../i18n/LanguageContext';
import { formatINR, buildUpiUri } from '../lib/formatters';

export default function CheckoutPage() {
  const { profile } = useAuth();
  const { items, subtotal, deliveryFee, total, clearCart } = useCart();
  const { lang, t } = useLanguage();
  const navigate = useNavigate();

  const upiId = import.meta.env.VITE_UPI_ID || 'venkatmarket@okaxis';
  const upiPhone = import.meta.env.VITE_UPI_PHONE || '9876543210';
  const shopName = import.meta.env.VITE_SHOP_NAME || 'Venkat Vegetables Market';

  const [customerName, setCustomerName] = useState(
    () => localStorage.getItem('vvm_guest_name') || ''
  );
  const [customerPhone, setCustomerPhone] = useState(
    () => localStorage.getItem('vvm_guest_phone') || ''
  );
  const [deliveryAddress, setDeliveryAddress] = useState(
    () => localStorage.getItem('vvm_guest_address') || ''
  );
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [upiReference, setUpiReference] = useState('');
  const [copiedField, setCopiedField] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (profile) {
      setCustomerName((prev) => prev || profile.full_name || '');
      setCustomerPhone((prev) => prev || profile.phone || '');
      setDeliveryAddress((prev) => prev || profile.default_address || '');
    }
  }, [profile]);

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <ShoppingBag className="w-12 h-12 text-stone-300 mx-auto" />
        <p className="font-semibold text-stone-700">{t('cart.empty')}</p>
        <Link
          to="/"
          className="inline-block px-5 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold"
        >
          {t('orders.continueShopping')}
        </Link>
      </div>
    );
  }

  const upiUri = buildUpiUri({
    upiId,
    shopName,
    orderNumber: 'NEW',
    amount: total,
  });

  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
    upiUri
  )}`;

  const handleCopy = (field, value) => {
    navigator.clipboard.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(''), 1800);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!supabase) {
      setError('Store connection not configured.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const payloadItems = items.map((item) => ({
        vegetable_id: item.id,
        quantity: item.quantity,
      }));

      const { data: order, error: rpcError } = await supabase.rpc('place_order', {
        p_customer_name: customerName.trim(),
        p_customer_phone: customerPhone.trim(),
        p_delivery_address: deliveryAddress.trim(),
        p_payment_method: paymentMethod,
        p_upi_reference: paymentMethod === 'UPI' ? upiReference.trim() : null,
        p_notes: notes.trim() || null,
        p_items: payloadItems,
      });

      if (rpcError) throw rpcError;

      // Save customer details & order ID locally so guest customers can track orders without an account
      localStorage.setItem('vvm_guest_name', customerName.trim());
      localStorage.setItem('vvm_guest_phone', customerPhone.trim());
      localStorage.setItem('vvm_guest_address', deliveryAddress.trim());
      try {
        const existing = JSON.parse(localStorage.getItem('vvm_guest_orders') || '[]');
        const next = [order.id, ...existing.filter((id) => id !== order.id)].slice(0, 30);
        localStorage.setItem('vvm_guest_orders', JSON.stringify(next));
      } catch {
        localStorage.setItem('vvm_guest_orders', JSON.stringify([order.id]));
      }

      clearCart();
      navigate(`/order-confirmation/${order.id}`, { state: { order } });
    } catch (err) {
      setError(err.message || 'Unable to place order');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-extrabold text-stone-900 mb-6">{t('checkout.title')}</h1>

      {error && (
        <div className="mb-6 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 font-medium">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Delivery & Payment */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
            <h2 className="font-bold text-lg text-stone-900">
              {t('checkout.customerDetails')}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  {t('checkout.nameLabel')}
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  {t('checkout.phoneLabel')}
                </label>
                <input
                  type="tel"
                  required
                  pattern="[0-9]{10}"
                  placeholder="9876543210"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                {t('checkout.addressLabel')}
              </label>
              <textarea
                rows={3}
                required
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                {t('checkout.notesLabel')}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          {/* Payment Options */}
          <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
            <h2 className="font-bold text-lg text-stone-900">{t('checkout.paymentTitle')}</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMethod('COD')}
                className={`p-4 rounded-xl border-2 text-left transition flex items-start gap-3 ${
                  paymentMethod === 'COD'
                    ? 'border-brand-600 bg-brand-50/50'
                    : 'border-stone-200 hover:border-stone-300'
                }`}
              >
                <Banknote className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-sm text-stone-900">{t('checkout.codTitle')}</p>
                  <p className="text-xs text-stone-500 mt-0.5">{t('checkout.codDesc')}</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('UPI')}
                className={`p-4 rounded-xl border-2 text-left transition flex items-start gap-3 ${
                  paymentMethod === 'UPI'
                    ? 'border-brand-600 bg-brand-50/50'
                    : 'border-stone-200 hover:border-stone-300'
                }`}
              >
                <Smartphone className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-sm text-stone-900">{t('checkout.upiTitle')}</p>
                  <p className="text-xs text-stone-500 mt-0.5">
                    {t('checkout.upiDesc', { upiPhone })}
                  </p>
                </div>
              </button>
            </div>

            {paymentMethod === 'UPI' && (
              <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-4">
                <div className="flex flex-col sm:flex-row items-center gap-5">
                  <div className="bg-white p-2.5 rounded-xl border border-stone-200 shrink-0 text-center">
                    <img
                      src={qrImageUrl}
                      alt="UPI Payment QR"
                      className="w-36 h-36 object-contain"
                    />
                    <p className="text-[11px] font-bold text-brand-700 mt-1">
                      {formatINR(total)}
                    </p>
                  </div>

                  <div className="flex-1 w-full space-y-2.5 text-xs">
                    <p className="font-bold text-stone-800 text-sm">
                      {t('checkout.upiScanTitle')}
                    </p>

                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-white border border-stone-200">
                      <div>
                        <span className="block text-[11px] text-stone-500">
                          {t('checkout.upiPhoneLabel')}
                        </span>
                        <span className="font-mono font-bold text-sm text-stone-900">
                          {upiPhone}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy('phone', upiPhone)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-stone-100 hover:bg-stone-200 font-semibold text-stone-700"
                      >
                        {copiedField === 'phone' ? (
                          <Check className="w-3.5 h-3.5 text-brand-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {copiedField === 'phone' ? t('checkout.copied') : t('checkout.copy')}
                        </span>
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-white border border-stone-200">
                      <div>
                        <span className="block text-[11px] text-stone-500">
                          {t('checkout.upiIdLabel')}
                        </span>
                        <span className="font-mono font-bold text-stone-900">{upiId}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy('upi', upiId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-stone-100 hover:bg-stone-200 font-semibold text-stone-700"
                      >
                        {copiedField === 'upi' ? (
                          <Check className="w-3.5 h-3.5 text-brand-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {copiedField === 'upi' ? t('checkout.copied') : t('checkout.copy')}
                        </span>
                      </button>
                    </div>

                    <a
                      href={upiUri}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
                    >
                      <span>{t('checkout.openUpiApp')}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    {t('checkout.upiRefLabel')}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 432198765432"
                    value={upiReference}
                    onChange={(e) => setUpiReference(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Order Summary */}
        <div className="bg-white rounded-2xl border border-stone-200 p-6 h-fit space-y-4">
          <h2 className="font-bold text-lg text-stone-900">{t('checkout.orderSummary')}</h2>

          <div className="divide-y divide-stone-100 max-h-72 overflow-y-auto">
            {items.map((item) => (
              <div key={item.id} className="py-2.5 flex justify-between gap-3 text-sm">
                <div>
                  <p className="font-medium text-stone-900">
                    {lang === 'ta' ? item.name_ta : item.name_en}
                  </p>
                  <p className="text-xs text-stone-500">
                    {item.quantity} × {formatINR(item.price)} ({t(`units.${item.unit}`)})
                  </p>
                </div>
                <span className="font-semibold text-stone-900">
                  {formatINR(item.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-stone-200 space-y-2 text-sm">
            <div className="flex justify-between text-stone-600">
              <span>{t('cart.subtotal')}</span>
              <span>{formatINR(subtotal)}</span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>{t('cart.deliveryFee')}</span>
              <span className={deliveryFee === 0 ? 'text-brand-700 font-semibold' : ''}>
                {deliveryFee === 0 ? t('cart.free') : formatINR(deliveryFee)}
              </span>
            </div>
            <div className="flex justify-between font-extrabold text-base text-stone-900 pt-2 border-t border-stone-200">
              <span>{t('cart.total')}</span>
              <span>{formatINR(total)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-bold text-sm shadow-sm transition"
          >
            {submitting ? t('checkout.placingOrder') : t('checkout.placeOrder')}
          </button>
        </div>
      </form>
    </div>
  );
}
