import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AuthGateProvider } from './context/AuthGateContext';
import { WishlistProvider } from './context/WishlistContext';
import { DesignBoardProvider } from './context/DesignBoardContext';
import AppRoutes from './routes/AppRoutes';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AuthGateProvider>
          <WishlistProvider>
            <DesignBoardProvider>
              <AppRoutes />
            </DesignBoardProvider>
          </WishlistProvider>
        </AuthGateProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
