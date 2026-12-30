import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { AuthGateProvider } from './context/AuthGateContext';
import { WishlistProvider } from './context/WishlistContext';
import { DesignBoardProvider } from './context/DesignBoardContext';
import { CartProvider } from './context/CartContext';
import AppRoutes from './routes/AppRoutes';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AuthGateProvider>
            <WishlistProvider>
              <DesignBoardProvider>
                <CartProvider>
                  <AppRoutes />
                </CartProvider>
              </DesignBoardProvider>
            </WishlistProvider>
          </AuthGateProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
