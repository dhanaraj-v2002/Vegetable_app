import { useNavigate } from 'react-router-dom';
import { X, Plus, Minus, Trash2, ShoppingBasket, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../i18n/LanguageContext';
import { formatINR, FREE_DELIVERY_THRESHOLD } from '../lib/formatters';

export default function CartDrawer() {
  const {
    items,
    isOpen,
    setIsOpen,
    updateQuantity,
    removeItem,
    clearCart,
    subtotal,
    deliveryFee,
    total,
  } = useCart();
  const { lang, t } = useLanguage();
  const navigate = useNavigate();

  if (!isOpen) return null;

  const remainingForFree = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal);

  const handleCheckout = () => {
    setIsOpen(false);
    navigate('/checkout');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-stone-950/40 backdrop-blur-xs"
        onClick={() => setIsOpen(false)}
      />

      <aside className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBasket className="w-5 h-5 text-brand-600" />
            <h2 className="font-bold text-lg text-stone-900">{t('cart.title')}</h2>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="p-2 rounded-lg text-stone-500 hover:bg-stone-100"
            aria-label="Close Cart"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Delivery Banner */}
        {items.length > 0 && remainingForFree > 0 && (
          <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-100 text-xs font-medium text-amber-800">
            {t('cart.freeDeliveryTip', { amount: formatINR(remainingForFree) })}
          </div>
        )}

        {/* Items */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-16 h-16 rounded-2xl bg-stone-100 text-stone-400 flex items-center justify-center mb-4">
                <ShoppingBasket className="w-8 h-8" />
              </div>
              <p className="font-semibold text-stone-800">{t('cart.empty')}</p>
              <p className="text-sm text-stone-500 mt-1">{t('cart.emptyHint')}</p>
            </div>
          ) : (
            items.map((item) => {
              const name = lang === 'ta' ? item.name_ta : item.name_en;
              return (
                <div
                  key={item.id}
                  className="flex items-center gap-3 p-3 rounded-xl border border-stone-200 bg-stone-50/60"
                >
                  <img
                    src={
                      item.image_url ||
                      'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=200&q=60'
                    }
                    alt={name}
                    className="w-16 h-16 rounded-lg object-cover bg-stone-200 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <h4 className="font-semibold text-sm text-stone-900 truncate">{name}</h4>
                    <p className="text-xs text-stone-500">
                      {formatINR(item.price)} / {t(`units.${item.unit}`)}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <div className="inline-flex items-center border border-stone-200 bg-white rounded-lg">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, -1)}
                          className="p-1.5 hover:bg-stone-100 text-stone-700"
                          aria-label="Decrease"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-bold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, 1)}
                          disabled={item.quantity >= item.stock_qty}
                          className="p-1.5 hover:bg-stone-100 disabled:opacity-40 text-stone-700"
                          aria-label="Increase"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="p-1.5 text-stone-400 hover:text-red-600"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="text-right font-bold text-sm text-stone-900">
                    {formatINR(item.price * item.quantity)}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Totals */}
        {items.length > 0 && (
          <div className="p-5 border-t border-stone-200 bg-stone-50 space-y-3">
            <div className="space-y-1.5 text-sm">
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
              <div className="flex justify-between font-bold text-base text-stone-900 pt-2 border-t border-stone-200">
                <span>{t('cart.total')}</span>
                <span>{formatINR(total)}</span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={clearCart}
                className="px-3 py-2.5 rounded-xl border border-stone-300 text-xs font-semibold text-stone-600 hover:bg-stone-100 transition"
              >
                {t('cart.clear')}
              </button>
              <button
                type="button"
                onClick={handleCheckout}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-sm transition"
              >
                <span>{t('cart.checkout')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
