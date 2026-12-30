import React from 'react';
import { Routes, Route } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout';

// Route View Pages
import HomePage from '../pages/HomePage';
import InspirationPage from '../pages/InspirationPage';
import InspirationDetailPage from '../pages/InspirationDetailPage';
import CatalogPage from '../pages/CatalogPage';
import ProductDetailPage from '../pages/ProductDetailPage';
import CustomizerPage from '../pages/CustomizerPage';
import ProductCustomizerPage from '../pages/ProductCustomizerPage';
import WishlistPage from '../pages/WishlistPage';
import CartPage from '../pages/CartPage';
import CheckoutPage from '../pages/CheckoutPage';
import OrderConfirmationPage from '../pages/OrderConfirmationPage';
import MyOrdersPage from '../pages/MyOrdersPage';
import OrderDetailPage from '../pages/OrderDetailPage';
import DesignBoardsPage from '../pages/DesignBoardsPage';
import DesignBoardDetailPage from '../pages/DesignBoardDetailPage';
import RoomPlannerPage from '../pages/RoomPlannerPage';
import ConsultationPage from '../pages/ConsultationPage';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import AdminDashboardPage from '../pages/AdminDashboardPage';
import NotFoundPage from '../pages/NotFoundPage';
import ProtectedRoute from '../components/ProtectedRoute';

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        {/* Public Browse-First Routes */}
        <Route path="/" element={<HomePage />} />
        <Route path="/inspiration" element={<InspirationPage />} />
        <Route path="/inspiration/:id" element={<InspirationDetailPage />} />
        <Route path="/catalog" element={<CatalogPage />} />
        <Route path="/catalog/:id" element={<ProductDetailPage />} />
        <Route path="/customizer" element={<CustomizerPage />} />
        <Route path="/customizer/:productId" element={<ProductCustomizerPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Protected Personal Workspace Routes */}
        <Route
          path="/wishlist"
          element={
            <ProtectedRoute authMessage="Sign in or create an account to view and manage your saved wishlist.">
              <WishlistPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cart"
          element={
            <ProtectedRoute authMessage="Sign in or create an account to view your shopping cart.">
              <CartPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/checkout"
          element={
            <ProtectedRoute authMessage="Sign in or create an account to complete your furniture order.">
              <CheckoutPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders/confirmation/:id"
          element={
            <ProtectedRoute authMessage="Sign in to view your order confirmation.">
              <OrderConfirmationPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoute authMessage="Sign in to view your order history.">
              <MyOrdersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders/:id"
          element={
            <ProtectedRoute authMessage="Sign in to view your order details.">
              <OrderDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/boards"
          element={
            <ProtectedRoute authMessage="Sign in or create an account to create and manage your design boards.">
              <DesignBoardsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/boards/:id"
          element={
            <ProtectedRoute authMessage="Sign in or create an account to view and edit this design board.">
              <DesignBoardDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/room-planner"
          element={
            <ProtectedRoute authMessage="Sign in or create an account to create and save room layouts.">
              <RoomPlannerPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/consultation"
          element={
            <ProtectedRoute authMessage="Sign in or create an account to submit and track design consultations.">
              <ConsultationPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route
        path="/admin"
        element={
          <ProtectedRoute adminOnly={true}>
            <AdminDashboardPage />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}
