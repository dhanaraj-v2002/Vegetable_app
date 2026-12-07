import { useEffect, useState, useMemo } from 'react';
import {
  Search,
  Sparkles,
  Truck,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  User,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useLanguage } from '../i18n/LanguageContext';
import { useCart } from '../context/CartContext';
import VegetableCard from '../components/VegetableCard';

export default function HomePage() {
  const { lang, t } = useLanguage();
  const { syncWithCatalog } = useCart();
  const [categories, setCategories] = useState([]);
  const [vegetables, setVegetables] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [ownerImgMissing, setOwnerImgMissing] = useState(false);

  const shopOwnerName = import.meta.env.VITE_SHOP_NAME || 'Venkat Vegetables Market';

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    async function loadCatalog() {
      setLoading(true);
      const [{ data: catData }, { data: vegData }] = await Promise.all([
        supabase.from('categories').select('*').order('sort_order', { ascending: true }),
        supabase
          .from('vegetables')
          .select('*')
          .eq('is_active', true)
          .order('name_en', { ascending: true }),
      ]);

      if (!active) return;
      setCategories(catData || []);
      const list = vegData || [];
      setVegetables(list);
      syncWithCatalog(list);
      setLoading(false);
    }

    loadCatalog();

    // Realtime stock & price updates
    const channel = supabase
      .channel('public-vegetables-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'vegetables' },
        (payload) => {
          setVegetables((prev) => {
            let next = [...prev];
            if (payload.eventType === 'INSERT' && payload.new.is_active) {
              next.push(payload.new);
            } else if (payload.eventType === 'UPDATE') {
              if (!payload.new.is_active) {
                next = next.filter((v) => v.id !== payload.new.id);
              } else {
                const exists = next.some((v) => v.id === payload.new.id);
                next = exists
                  ? next.map((v) => (v.id === payload.new.id ? payload.new : v))
                  : [...next, payload.new];
              }
            } else if (payload.eventType === 'DELETE') {
              next = next.filter((v) => v.id !== payload.old.id);
            }
            syncWithCatalog(next);
            return next;
          });
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [syncWithCatalog]);

  const filteredVegetables = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vegetables.filter((veg) => {
      const matchesCat =
        selectedCategory === 'all' || veg.category_id === selectedCategory;
      const matchesSearch =
        !q ||
        veg.name_en.toLowerCase().includes(q) ||
        veg.name_ta.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [vegetables, selectedCategory, searchQuery]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {!isSupabaseConfigured && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-amber-900">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-bold">Supabase Environment Not Configured</p>
            <p className="text-amber-800 mt-0.5">
              Copy <code>.env.example</code> to <code>.env</code>, add your{' '}
              <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>, and run{' '}
              <code>supabase/schema.sql</code> &amp; <code>supabase/seed.sql</code> in Supabase.
            </p>
          </div>
        </div>
      )}

      {/* Hero Banner with Natural Vegetables Collage & Small Circle Owner Photo */}
      <section className="relative overflow-hidden rounded-3xl text-white p-6 sm:p-10 shadow-lg bg-stone-900">
        <img
          src="/hero-vegetables.png"
          alt="Fresh natural vegetables collage"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-stone-950/85 via-stone-900/70 to-stone-900/45" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>{t('hero.badge')}</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              {t('hero.title')}
            </h1>
            <p className="text-sm sm:text-base text-stone-100/90 leading-relaxed">
              {t('hero.subtitle')}
            </p>

            <div className="flex flex-wrap gap-3 pt-2 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/35 backdrop-blur border border-white/15">
                <Truck className="w-4 h-4 text-amber-300" />
                {t('hero.freeDelivery')}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/35 backdrop-blur border border-white/15">
                <RefreshCw className="w-4 h-4 text-amber-300" />
                {t('hero.freshStock')}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/35 backdrop-blur border border-white/15">
                <ShieldCheck className="w-4 h-4 text-amber-300" />
                {t('hero.paymentBadge')}
              </span>
            </div>
          </div>

          {/* Small Circle Owner Photo */}
          <div className="flex md:flex-col items-center gap-3 md:text-center shrink-0 bg-black/35 backdrop-blur-md px-4 py-3 rounded-2xl border border-white/15 self-start md:self-center">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 border-amber-300 bg-stone-800 flex items-center justify-center shadow-md shrink-0">
              {!ownerImgMissing ? (
                <img
                  src="/owner.jpg"
                  alt={shopOwnerName}
                  onError={() => setOwnerImgMissing(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-8 h-8 text-amber-300" />
              )}
            </div>
            <div className="leading-tight">
              <p className="text-xs font-bold text-white">Venkatachalam</p>
              <p className="text-[11px] text-amber-300 font-medium">
                Kannugudi, 6383156314
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Search & Category Filter */}
      <section className="space-y-4">
        <div className="relative max-w-xl">
          <Search className="w-5 h-5 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('catalog.searchPlaceholder')}
            className="w-full pl-11 pr-4 py-3 rounded-2xl border border-stone-200 bg-white text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition ${
              selectedCategory === 'all'
                ? 'bg-brand-600 text-white shadow-sm'
                : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
          >
            {t('catalog.allCategories')}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition ${
                selectedCategory === cat.id
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
              }`}
            >
              {lang === 'ta' ? cat.name_ta : cat.name_en}
            </button>
          ))}
        </div>
      </section>

      {/* Product Grid */}
      {loading ? (
        <div className="py-16 text-center text-stone-500 text-sm">{t('catalog.loading')}</div>
      ) : filteredVegetables.length === 0 ? (
        <div className="py-16 text-center bg-white rounded-2xl border border-stone-200 space-y-3">
          <p className="text-stone-600 font-medium">{t('catalog.noResults')}</p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setSearchQuery('');
            }}
            className="px-4 py-2 rounded-xl bg-brand-50 text-brand-700 text-sm font-semibold hover:bg-brand-100"
          >
            {t('catalog.clearFilters')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredVegetables.map((veg) => (
            <VegetableCard key={veg.id} vegetable={veg} />
          ))}
        </div>
      )}
    </div>
  );
}
