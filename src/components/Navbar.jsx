import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Sprout,
  ShoppingBasket,
  Languages,
  Package,
  ShieldCheck,
  LogOut,
  User,
  Menu,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export default function Navbar() {
  const { lang, toggleLanguage, t } = useLanguage();
  const { user, profile, isAdmin, signOut } = useAuth();
  const { itemCount, setIsOpen } = useCart();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    setMobileMenuOpen(false);
    navigate('/');
  };

  const isActive = (path) => location.pathname === path;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-stone-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center shadow-sm">
            <Sprout className="w-5 h-5" />
          </div>
          <div className="leading-tight">
            <span className="block font-bold text-stone-900 text-base sm:text-lg tracking-tight">
              {t('brandName')}
            </span>
            <span className="hidden sm:block text-xs text-stone-500">
              {t('brandTagline')}
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1">
          <Link
            to="/"
            className={`px-3 py-2 rounded-lg text-sm font-medium transition ${
              isActive('/')
                ? 'bg-brand-50 text-brand-700'
                : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            {t('nav.home')}
          </Link>

          <Link
            to="/orders"
            className={`px-3 py-2 rounded-lg text-sm font-medium transition flex items-center gap-1.5 ${
              location.pathname.startsWith('/orders')
                ? 'bg-brand-50 text-brand-700'
                : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            <Package className="w-4 h-4" />
            {t('nav.orders')}
          </Link>

          <Link
            to={isAdmin ? '/admin' : '/admin/login'}
            className={`px-3 py-2 rounded-lg text-sm font-medium transition flex items-center gap-1.5 ${
              location.pathname.startsWith('/admin')
                ? 'bg-amber-50 text-amber-800'
                : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            {t('nav.admin')}
          </Link>
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          {/* Language Switcher */}
          <button
            type="button"
            onClick={toggleLanguage}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs sm:text-sm font-semibold text-stone-700 transition"
            aria-label="Switch Language"
          >
            <Languages className="w-4 h-4 text-brand-600" />
            <span>{lang === 'en' ? 'தமிழ்' : 'EN'}</span>
          </button>

          {/* Show logged-in admin/user pill if signed in */}
          {user && (
            <div className="hidden md:flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-stone-100 text-xs font-medium text-stone-700">
                <User className="w-3.5 h-3.5 text-brand-600" />
                {profile?.full_name || user.email?.split('@')[0]}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-600 hover:bg-red-50 hover:text-red-700 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                {t('nav.logout')}
              </button>
            </div>
          )}

          {/* Cart Button */}
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="relative inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-sm transition"
          >
            <ShoppingBasket className="w-4 h-4" />
            <span className="hidden sm:inline">{t('nav.cart')}</span>
            {itemCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-amber-400 text-stone-950 text-xs font-bold">
                {itemCount}
              </span>
            )}
          </button>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg text-stone-600 hover:bg-stone-100"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-stone-200 bg-white px-4 py-3 space-y-1">
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-sm font-medium text-stone-700 hover:bg-stone-100"
          >
            {t('nav.home')}
          </Link>
          <Link
            to="/orders"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-sm font-medium text-stone-700 hover:bg-stone-100"
          >
            {t('nav.orders')}
          </Link>
          <Link
            to={isAdmin ? '/admin' : '/admin/login'}
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-sm font-medium text-stone-700 hover:bg-stone-100"
          >
            {t('nav.admin')}
          </Link>
          {user && (
            <div className="pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50"
              >
                {t('nav.logout')} ({profile?.full_name || user.email})
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
