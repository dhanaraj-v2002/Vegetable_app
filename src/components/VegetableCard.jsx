import { useState } from 'react';
import { Plus, Minus, ShoppingBag, Leaf } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { useCart } from '../context/CartContext';
import { formatINR } from '../lib/formatters';

export default function VegetableCard({ vegetable }) {
  const { lang, t } = useLanguage();
  const { items, addItem, updateQuantity } = useCart();
  const [imgError, setImgError] = useState(false);

  const cartItem = items.find((i) => i.id === vegetable.id);
  const qtyInCart = cartItem?.quantity || 0;
  const isOutOfStock = vegetable.stock_qty <= 0;
  const isLowStock = vegetable.stock_qty > 0 && vegetable.stock_qty <= 5;

  const primaryName = lang === 'ta' ? vegetable.name_ta : vegetable.name_en;
  const secondaryName = lang === 'ta' ? vegetable.name_en : vegetable.name_ta;
  const unitLabel = t(`units.${vegetable.unit}`);

  return (
    <div className="group bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col">
      {/* Image */}
      <div className="relative aspect-[4/3] bg-stone-100 overflow-hidden">
        {vegetable.image_url && !imgError ? (
          <img
            src={vegetable.image_url}
            alt={primaryName}
            loading="lazy"
            onError={() => setImgError(true)}
            className={`w-full h-full object-cover group-hover:scale-105 transition duration-300 ${
              isOutOfStock ? 'opacity-50 grayscale' : ''
            }`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-brand-600/40">
            <Leaf className="w-12 h-12" />
          </div>
        )}

        {/* Stock Badge */}
        <div className="absolute top-2.5 left-2.5">
          {isOutOfStock ? (
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-red-600 text-white shadow-sm">
              {t('catalog.outOfStock')}
            </span>
          ) : isLowStock ? (
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500 text-stone-950 shadow-sm">
              {t('catalog.lowStock', { count: vegetable.stock_qty })}
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-white/90 backdrop-blur text-stone-700 shadow-sm">
              {vegetable.stock_qty} {t('catalog.inStock')}
            </span>
          )}
        </div>
      </div>

      {/* Details */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <h3 className="font-bold text-stone-900 text-base leading-snug line-clamp-1">
            {primaryName}
          </h3>
          <p className="text-xs text-stone-500 mt-0.5 line-clamp-1">{secondaryName}</p>
        </div>

        <div className="flex items-end justify-between gap-2 pt-1">
          <div>
            <span className="text-lg font-extrabold text-brand-700">
              {formatINR(vegetable.price)}
            </span>
            <span className="text-xs text-stone-500 font-medium"> / {unitLabel}</span>
          </div>

          {isOutOfStock ? (
            <button
              type="button"
              disabled
              className="px-3 py-2 rounded-xl bg-stone-100 text-stone-400 text-xs font-semibold cursor-not-allowed"
            >
              {t('catalog.outOfStock')}
            </button>
          ) : qtyInCart > 0 ? (
            <div className="inline-flex items-center gap-1 bg-brand-600 text-white rounded-xl p-1 shadow-sm">
              <button
                type="button"
                onClick={() => updateQuantity(vegetable.id, -1)}
                className="w-7 h-7 rounded-lg hover:bg-brand-700 flex items-center justify-center transition"
                aria-label="Decrease quantity"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="min-w-[24px] text-center text-sm font-bold">{qtyInCart}</span>
              <button
                type="button"
                onClick={() => updateQuantity(vegetable.id, 1)}
                disabled={qtyInCart >= vegetable.stock_qty}
                className="w-7 h-7 rounded-lg hover:bg-brand-700 disabled:opacity-40 flex items-center justify-center transition"
                aria-label="Increase quantity"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => addItem(vegetable)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{t('catalog.addToCart')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
