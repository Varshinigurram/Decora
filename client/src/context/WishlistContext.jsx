import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from './AuthContext';
import { useAuthGate } from './AuthGateContext';
import { useToast } from './ToastContext';
import { wishlistService } from '../services/wishlistService';

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const { requireAuth, consumePendingAction } = useAuthGate();
  const { showToast } = useToast();
  const [wishlistIds, setWishlistIds] = useState(() => new Set());

  const [isLoading, setIsLoading] = useState(false);
  const isSyncingRef = useRef(false);
  const wasAuthenticatedRef = useRef(false);

  /**
   * Syncs / fetches wishlist from MongoDB when user is authenticated.
   */
  const loadUserWishlist = useCallback(async () => {
    if (!isAuthenticated || isSyncingRef.current) return;
    try {
      setIsLoading(true);
      isSyncingRef.current = true;

      // 1. Migrate any legacy guest items safely (if present from prior sessions)
      let guestIds = [];
      try {
        guestIds = wishlistService.getGuestWishlistIds();
      } catch {
        guestIds = [];
      }

      let data;
      if (guestIds.length > 0) {
        data = await wishlistService.syncWishlist(guestIds);
        wishlistService.clearGuestStorage();
      } else {
        data = await wishlistService.getWishlist();
      }

      let nextIds = new Set(Array.isArray(data?.productIds) ? data.productIds : []);

      // 2. Execute any explicitly requested pending wishlist action once
      const pending = consumePendingAction('wishlist_add');
      if (pending?.productId && !nextIds.has(pending.productId)) {
        try {
          const addedData = await wishlistService.addItem(pending.productId);
          if (addedData && Array.isArray(addedData.productIds)) {
            nextIds = new Set(addedData.productIds);
          } else {
            nextIds.add(pending.productId);
          }
        } catch (addErr) {
          console.error('Failed to complete pending wishlist save:', addErr);
        }
      }

      setWishlistIds(nextIds);
    } catch (err) {
      console.error('Failed to sync authenticated wishlist with server:', err);
    } finally {
      setIsLoading(false);
      isSyncingRef.current = false;
    }
  }, [isAuthenticated, consumePendingAction]);

  useEffect(() => {
    if (isAuthLoading) return;

    if (isAuthenticated) {
      wasAuthenticatedRef.current = true;
      loadUserWishlist();
    } else if (wasAuthenticatedRef.current) {
      wasAuthenticatedRef.current = false;
      setWishlistIds(new Set());
    } else {
      setWishlistIds(new Set());
    }
  }, [isAuthenticated, isAuthLoading, loadUserWishlist]);

  const toggleWishlist = async (productId) => {
    if (!productId) return;

    if (!isAuthenticated) {
      requireAuth({
        title: 'Save Your Favourites',
        description: 'Sign in or create an account to save furniture pieces to your personal wishlist.',
        pendingAction: { type: 'wishlist_add', productId },
      });
      return;
    }

    // Optimistic UI update
    const previous = new Set(wishlistIds);
    const next = new Set(previous);
    const isAdding = !next.has(productId);
    if (isAdding) {
      next.add(productId);
    } else {
      next.delete(productId);
    }
    setWishlistIds(next);

    try {
      await wishlistService.toggleWishlist(productId);
      showToast({
        type: 'success',
        message: isAdding ? 'Saved to your wishlist.' : 'Removed from your wishlist.',
      });
    } catch (err) {
      console.error('Wishlist server toggle failed, rolling back:', err);
      setWishlistIds(previous);
      showToast({
        type: 'error',
        message: 'Could not update wishlist. Please try again.',
      });
    }
  };

  const isInWishlist = (productId) => {
    if (!isAuthenticated || !productId) return false;
    return wishlistIds.has(productId);
  };

  const addToWishlist = async (productId) => {
    if (!productId) return;

    if (!isAuthenticated) {
      requireAuth({
        title: 'Save Your Favourites',
        description: 'Sign in or create an account to save furniture pieces to your personal wishlist.',
        pendingAction: { type: 'wishlist_add', productId },
      });
      return;
    }

    if (wishlistIds.has(productId)) return;

    const previous = new Set(wishlistIds);
    setWishlistIds(new Set(previous).add(productId));

    try {
      await wishlistService.addItem(productId);
      showToast({ type: 'success', message: 'Saved to your wishlist.' });
    } catch (err) {
      console.error('Wishlist server add failed, rolling back:', err);
      setWishlistIds(previous);
      showToast({ type: 'error', message: 'Could not save to wishlist. Please try again.' });
    }
  };

  const removeFromWishlist = async (productId) => {
    if (!productId || !wishlistIds.has(productId)) return;

    const previous = new Set(wishlistIds);
    const next = new Set(previous);
    next.delete(productId);
    setWishlistIds(next);

    if (isAuthenticated) {
      try {
        await wishlistService.removeItem(productId);
        showToast({ type: 'info', message: 'Removed from your wishlist.' });
      } catch (err) {
        console.error('Wishlist server remove failed, rolling back:', err);
        setWishlistIds(previous);
        showToast({ type: 'error', message: 'Could not remove item from wishlist.' });
      }
    }
  };

  const clearWishlist = async () => {
    const previous = new Set(wishlistIds);
    setWishlistIds(new Set());

    if (isAuthenticated) {
      try {
        await wishlistService.clearWishlist();
        showToast({ type: 'info', message: 'Wishlist cleared.' });
      } catch (err) {
        console.error('Wishlist server clear failed, rolling back:', err);
        setWishlistIds(previous);
        showToast({ type: 'error', message: 'Could not clear wishlist. Please try again.' });
      }
    } else {
      wishlistService.clearGuestStorage();
      showToast({ type: 'info', message: 'Wishlist cleared.' });
    }
  };

  const value = {
    wishlistIds,
    wishlistCount: wishlistIds.size,
    isLoading,
    isInWishlist,
    toggleWishlist,
    addToWishlist,
    removeFromWishlist,
    clearWishlist,
    refreshWishlist: loadUserWishlist,
  };

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return context;
}
