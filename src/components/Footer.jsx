import { Sprout, Phone, MapPin, Clock } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export default function Footer() {
  const { t, lang } = useLanguage();

  return (
    <footer className="bg-stone-900 text-stone-300 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div>
          <div className="flex items-center gap-2 text-white font-bold text-lg mb-2">
            <Sprout className="w-5 h-5 text-brand-500" />
            <span>{t('brandName')}</span>
          </div>
          <p className="text-sm text-stone-400 leading-relaxed">
            {lang === 'ta'
              ? 'தினமும் காலை பண்ணையில் இருந்து நேரடியாக உங்கள் வீட்டிற்கு வரும் புதிய காய்கறிகள் மற்றும் கீரைகள்.'
              : 'Fresh, locally sourced Tamil Nadu vegetables and greens delivered daily from farm to doorstep.'}
          </p>
        </div>

        <div className="space-y-2 text-sm">
          <p className="font-semibold text-white">
            {lang === 'ta' ? 'கடை விவரங்கள்' : 'Store Details'}
          </p>
          <p className="flex items-center gap-2 text-stone-400">
            <MapPin className="w-4 h-4 text-brand-500 shrink-0" />
            <span>61, Munaiyar Street, Kannugudi west, Thanjavur, Tamil Nadu</span>
          </p>
          <p className="flex items-center gap-2 text-stone-400">
            <Phone className="w-4 h-4 text-brand-500 shrink-0" />
            <span>+91 9524579105</span>
          </p>
          <p className="flex items-center gap-2 text-stone-400">
            <Clock className="w-4 h-4 text-brand-500 shrink-0" />
            <span>6:00 AM – 9:00 PM</span>
          </p>
        </div>

        <div className="space-y-2 text-sm">
          <p className="font-semibold text-white">
            {lang === 'ta' ? 'கட்டணம் & டெலிவரி' : 'Payment & Delivery'}
          </p>
          <p className="text-stone-400">
            {lang === 'ta'
              ? 'UPI மற்றும் பொருள் பெற்றதும் பணம் (COD) வசதி உள்ளது.'
              : 'Supports Cash on Delivery (COD) and instant UPI payments.'}
          </p>
          <p className="text-xs text-stone-500 pt-2">
            © {new Date().getFullYear()} Venkat Vegetables Market
          </p>
        </div>
      </div>
    </footer>
  );
}
