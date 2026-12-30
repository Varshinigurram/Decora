import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Heart,
  ShoppingBag,
  Package,
  Compass,
  Sliders,
  Layout,
  Layers,
  Menu,
  X,
  User,
  Home,
  MessageSquare,
} from 'lucide-react';
import Button from '../common/Button';
import { useWishlist } from '../../context/WishlistContext';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';

export default function Navbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();
  const { wishlistCount } = useWishlist();
  const { cartCount } = useCart();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();

  const primaryNavLinks = [
    { label: 'Home', path: '/', icon: Home, exact: true },
    { label: 'Inspiration', path: '/inspiration', icon: Compass },
    { label: 'Furniture', path: '/catalog', icon: Layers },
    { label: 'Design Boards', path: '/boards', icon: Layout },
  ];

  const mobileSecondaryLinks = [
    { label: 'Customize Furniture', path: '/customizer', icon: Sliders },
    { label: 'Customize & Arrange', path: '/room-planner', icon: Layout },
    { label: 'Consultation', path: '/consultation', icon: MessageSquare },
  ];

  const isLinkActive = (path, exact) => {
    if (exact) {
      return location.pathname === path;
    }
    return location.pathname.startsWith(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-ivory/95 backdrop-blur-md border-b border-sand/40 transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        {/* Brand Identity Wordmark */}
        <Link to="/" className="flex items-center gap-2 group shrink-0" aria-label="Décora Homepage">
          <span className="font-serif text-2xl sm:text-3xl font-semibold tracking-wider text-charcoal group-hover:text-forest transition-colors">
            DÉCORA
          </span>
          <span className="text-[10px] uppercase tracking-widest text-taupe font-medium mt-1">
            Studio
          </span>
        </Link>

        {/* Desktop Primary Navigation */}
        <nav className="hidden lg:flex items-center space-x-6 xl:space-x-7" aria-label="Main Navigation">
          {primaryNavLinks.map((link) => {
            const active = isLinkActive(link.path, link.exact);
            return (
              <Link
                key={link.path}
                to={link.path}
                className={`text-sm tracking-wide whitespace-nowrap transition-all duration-150 py-1 border-b-2 ${
                  active
                    ? 'text-forest border-forest font-semibold'
                    : 'text-charcoal-muted border-transparent hover:text-charcoal hover:border-sand'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Action Icons & Utilities */}
        <div className="hidden lg:flex items-center space-x-3 shrink-0">
          <Link
            to="/wishlist"
            className={`p-2 rounded-full transition-colors relative ${
              isLinkActive('/wishlist', true)
                ? 'text-forest bg-ivory-subtle'
                : 'text-charcoal-muted hover:text-charcoal hover:bg-ivory-subtle'
            }`}
            title="My Saved Items"
            aria-label={`Wishlist (${wishlistCount} saved items)`}
          >
            <Heart className={`w-5 h-5 ${wishlistCount > 0 ? 'text-forest' : ''}`} />
            {wishlistCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-forest text-ivory text-[10px] font-mono font-medium rounded-full flex items-center justify-center shadow-sm">
                {wishlistCount}
              </span>
            )}
          </Link>

          <Link
            to="/cart"
            className={`p-2 rounded-full transition-colors relative ${
              isLinkActive('/cart', true)
                ? 'text-forest bg-ivory-subtle'
                : 'text-charcoal-muted hover:text-charcoal hover:bg-ivory-subtle'
            }`}
            title="Shopping Cart"
            aria-label={`Cart (${cartCount} items)`}
          >
            <ShoppingBag className={`w-5 h-5 ${cartCount > 0 ? 'text-forest' : ''}`} />
            {cartCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-forest text-ivory text-[10px] font-mono font-medium rounded-full flex items-center justify-center shadow-sm">
                {cartCount}
              </span>
            )}
          </Link>

          {isAuthenticated ? (
            <div className="flex items-center gap-2 pl-2 border-l border-sand/40">
              {isAdmin && (
                <Link
                  to="/admin"
                  className="text-[11px] font-mono uppercase px-2 py-0.5 bg-forest/10 text-forest rounded border border-forest/20 hover:bg-forest/20 transition-colors"
                >
                  Admin
                </Link>
              )}
              <Link
                to="/orders"
                className={`text-xs font-medium px-2 py-1 rounded transition-colors ${
                  isLinkActive('/orders', false)
                    ? 'text-forest bg-ivory-subtle font-semibold'
                    : 'text-charcoal-muted hover:text-charcoal'
                }`}
              >
                My Orders
              </Link>
              <span
                className="text-xs text-charcoal font-medium"
                title={user?.email}
              >
                {user?.fullName?.split(' ')[0] || 'Profile'}
              </span>
              <button
                type="button"
                onClick={logout}
                className="text-xs text-taupe hover:text-charcoal px-2 py-1 rounded transition-colors"
                title="Sign Out"
                aria-label="Sign Out"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors border ${
                isLinkActive('/login', true) || isLinkActive('/register', true)
                  ? 'text-forest bg-ivory-subtle border-forest/40'
                  : 'text-charcoal border-sand/60 hover:border-charcoal hover:bg-ivory-subtle'
              }`}
              title="Account & Login"
              aria-label="Login"
            >
              <User className="w-4 h-4" />
              <span>Login</span>
            </Link>
          )}
        </div>

        {/* Tablet / Mobile Navigation Actions */}
        <div className="flex lg:hidden items-center space-x-2">
          <Link
            to="/wishlist"
            className="p-2 text-charcoal-muted hover:text-charcoal hover:bg-ivory-subtle rounded-full relative"
            aria-label={`Wishlist (${wishlistCount} saved items)`}
          >
            <Heart className={`w-5 h-5 ${wishlistCount > 0 ? 'text-forest' : ''}`} />
            {wishlistCount > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[16px] h-[16px] px-0.5 bg-forest text-ivory text-[9px] font-mono font-medium rounded-full flex items-center justify-center">
                {wishlistCount}
              </span>
            )}
          </Link>
          <Link
            to="/cart"
            className="p-2 text-charcoal-muted hover:text-charcoal hover:bg-ivory-subtle rounded-full relative"
            aria-label={`Cart (${cartCount} items)`}
          >
            <ShoppingBag className={`w-5 h-5 ${cartCount > 0 ? 'text-forest' : ''}`} />
            {cartCount > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[16px] h-[16px] px-0.5 bg-forest text-ivory text-[9px] font-mono font-medium rounded-full flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 text-charcoal hover:bg-ivory-subtle rounded-md transition-colors"
            aria-label="Toggle navigation drawer"
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Slide-Over Menu */}
      {isMobileMenuOpen && (
        <div className="lg:hidden bg-ivory border-b border-sand/40 px-6 py-6 space-y-5 shadow-elevated">
          <nav className="flex flex-col space-y-2" aria-label="Mobile Navigation">
            {primaryNavLinks.map((link) => {
              const active = isLinkActive(link.path, link.exact);
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`text-base py-2.5 px-3 rounded flex items-center gap-3 transition-colors ${
                    active
                      ? 'bg-white text-forest font-semibold shadow-subtle border border-sand/40'
                      : 'text-charcoal hover:bg-ivory-subtle'
                  }`}
                  aria-current={active ? 'page' : undefined}
                >
                  <link.icon className={`w-5 h-5 ${active ? 'text-forest' : 'text-taupe'}`} />
                  {link.label}
                </Link>
              );
            })}
            <Link
              to="/wishlist"
              onClick={() => setIsMobileMenuOpen(false)}
              className="text-base py-2.5 px-3 rounded flex items-center justify-between text-charcoal hover:bg-ivory-subtle"
            >
              <span className="flex items-center gap-3">
                <Heart className="w-5 h-5 text-taupe" />
                Wishlist
              </span>
              {wishlistCount > 0 && (
                <span className="text-xs font-mono px-2 py-0.5 bg-forest text-ivory rounded-full">
                  {wishlistCount}
                </span>
              )}
            </Link>
            <Link
              to="/cart"
              onClick={() => setIsMobileMenuOpen(false)}
              className="text-base py-2.5 px-3 rounded flex items-center justify-between text-charcoal hover:bg-ivory-subtle"
            >
              <span className="flex items-center gap-3">
                <ShoppingBag className="w-5 h-5 text-taupe" />
                Shopping Cart
              </span>
              {cartCount > 0 && (
                <span className="text-xs font-mono px-2 py-0.5 bg-forest text-ivory rounded-full">
                  {cartCount}
                </span>
              )}
            </Link>
            {isAuthenticated && (
              <Link
                to="/orders"
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-base py-2.5 px-3 rounded flex items-center gap-3 text-charcoal hover:bg-ivory-subtle"
              >
                <Package className="w-5 h-5 text-taupe" />
                My Orders
              </Link>
            )}

            <div className="pt-2 mt-2 border-t border-sand/30 space-y-1">
              {mobileSecondaryLinks.map((link) => {
                const active = isLinkActive(link.path, false);
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`text-sm py-2 px-3 rounded flex items-center gap-3 transition-colors ${
                      active
                        ? 'bg-white text-forest font-semibold'
                        : 'text-charcoal-muted hover:text-charcoal hover:bg-ivory-subtle'
                    }`}
                  >
                    <link.icon className="w-4 h-4 text-taupe" />
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </nav>

          <div className="pt-4 border-t border-sand/40 flex flex-col gap-3">
            {isAuthenticated ? (
              <div className="pt-2 flex flex-col gap-2">
                <div className="px-3 py-2 bg-ivory-subtle rounded border border-sand/40 flex items-center justify-between">
                  <span className="text-xs text-charcoal font-medium truncate">
                    {user?.fullName}
                  </span>
                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="text-[10px] uppercase font-mono px-1.5 py-0.5 bg-forest text-ivory rounded"
                    >
                      Admin
                    </Link>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setIsMobileMenuOpen(false);
                  }}
                  className="text-center text-sm font-medium text-taupe py-2 hover:text-charcoal transition-colors"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-center text-sm font-medium text-charcoal py-2 hover:text-forest"
              >
                Sign In / Register
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
