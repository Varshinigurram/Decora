import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { useAuthGate } from './AuthGateContext';
import { useToast } from './ToastContext';
import { cartService } from '../services/cartService';

const CartContext = createContext(null);

const EMPTY_CART = {
  items: [],
  subtotal: 0,
  deliveryCharge: 0,
  totalAmount: 0,
  totalQuantity: 0,
  hasUnavailableItems: false,
};

export function CartProvider({ children }) {
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const { requireAuth } = useAuthGate();
  const { showToast } = useToast();
  const [cart, setCart] = useState(EMPTY_CART);
  const [isLoading, setIsLoading] = useState(false);

  const refreshCart = useCallback(async () => {
    if (!isAuthenticated) {
      setCart(EMPTY_CART);
      return;
    }
    try {
      setIsLoading(true);
      const data = await cartService.getCart();
      if (data) setCart(data);
    } catch (err) {
      console.error('Failed to load shopping cart:', err);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthLoading) return;
    if (isAuthenticated) {
      refreshCart();
    } else {
      setCart(EMPTY_CART);
    }
  }, [isAuthenticated, isAuthLoading, refreshCart]);

  const addToCart = async ({ productId, quantity = 1, configuration = {} }) => {
    if (!isAuthenticated) {
      requireAuth({
        title: 'Sign In to Add to Cart',
        description: 'Please sign in or create an account to add furniture to your shopping cart.',
      });
      return null;
    }
    const updated = await cartService.addItem({ productId, quantity, configuration });
    if (updated) setCart(updated);
    return updated;
  };

  const updateQuantity = async (cartItemId, quantity) => {
    if (!isAuthenticated) return null;
    const updated = await cartService.updateItemQuantity(cartItemId, quantity);
    if (updated) setCart(updated);
    return updated;
  };

  const removeFromCart = async (cartItemId) => {
    if (!isAuthenticated) return null;
    const updated = await cartService.removeItem(cartItemId);
    if (updated) {
      setCart(updated);
      showToast({ type: 'info', message: 'Item removed from cart.' });
    }
    return updated;
  };

  const clearCart = async () => {
    if (!isAuthenticated) return null;
    const updated = await cartService.clearCart();
    if (updated) {
      setCart(updated);
      showToast({ type: 'info', message: 'Shopping cart cleared.' });
    }
    return updated;
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        items: cart.items || [],
        cartCount: cart.totalQuantity || 0,
        subtotal: cart.subtotal || 0,
        totalAmount: cart.totalAmount || 0,
        hasUnavailableItems: Boolean(cart.hasUnavailableItems),
        isLoading,
        refreshCart,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
