import { CheckCircle2, Clock, PackageCheck, Truck, Home, XCircle } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

const STEPS = [
  { key: 'pending', icon: Clock },
  { key: 'confirmed', icon: CheckCircle2 },
  { key: 'packed', icon: PackageCheck },
  { key: 'out_for_delivery', icon: Truck },
  { key: 'delivered', icon: Home },
];

export default function OrderStatusTracker({ status }) {
  const { t } = useLanguage();

  if (status === 'cancelled') {
    return (
      <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-center gap-3 text-red-800">
        <XCircle className="w-6 h-6 shrink-0 text-red-600" />
        <div>
          <p className="font-bold text-sm">{t('orders.statuses.cancelled')}</p>
        </div>
      </div>
    );
  }

  const currentIdx = Math.max(
    0,
    STEPS.findIndex((s) => s.key === status)
  );

  return (
    <div className="py-4">
      <div className="grid grid-cols-5 gap-2">
        {STEPS.map((step, idx) => {
          const Icon = step.icon;
          const completed = idx <= currentIdx;
          const isCurrent = idx === currentIdx;

          return (
            <div key={step.key} className="flex flex-col items-center text-center relative">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition ${
                  completed
                    ? 'bg-brand-600 border-brand-600 text-white'
                    : 'bg-white border-stone-200 text-stone-400'
                } ${isCurrent ? 'ring-4 ring-brand-100' : ''}`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <span
                className={`mt-2 text-[11px] sm:text-xs font-semibold leading-tight ${
                  completed ? 'text-stone-900' : 'text-stone-400'
                }`}
              >
                {t(`orders.statuses.${step.key}`)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
