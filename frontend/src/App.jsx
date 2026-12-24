import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { SocketProvider } from './context/SocketContext';
import { OrderBuilderProvider } from './context/OrderBuilderContext';

import ProtectedRoute from './routes/ProtectedRoute';
import LoginModal from './components/LoginModal';
import RegisterModal from './components/RegisterModal';
import CustomerLayout from './layouts/CustomerLayout';
import AdminLayout from './layouts/AdminLayout';
import DeliveryLayout from './layouts/DeliveryLayout';

import HomePage from './pages/customer/HomePage';
import MillBuilderPage from './pages/customer/MillBuilderPage';
import PaymentCallbackPage from './pages/customer/PaymentCallbackPage';
import OrdersPage from './pages/customer/OrdersPage';
import OrderTrackingPage from './pages/customer/OrderTrackingPage';
import ProfilePage from './pages/customer/ProfilePage';

import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';

import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminOrdersPage from './pages/admin/AdminOrdersPage';
import AdminProductsPage from './pages/admin/AdminProductsPage';
import AdminIngredientsPage from './pages/admin/AdminIngredientsPage';
import AdminPricingPage from './pages/admin/AdminPricingPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminPaymentsPage from './pages/admin/AdminPaymentsPage';
import AdminReportsPage from './pages/admin/AdminReportsPage';
import AdminFooterPage from './pages/admin/AdminFooterPage';

import DeliveryDashboardPage from './pages/delivery/DeliveryDashboardPage';

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <SocketProvider>
          <OrderBuilderProvider>
            <BrowserRouter>
              <LoginModal />
              <RegisterModal />
              <Routes>
                {/* Public & Customer Routes */}
                <Route element={<CustomerLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/builder" element={<MillBuilderPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />

                  <Route
                    path="/payment/callback"
                    element={
                      <ProtectedRoute roles={['customer', 'admin']}>
                        <PaymentCallbackPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/orders"
                    element={
                      <ProtectedRoute roles={['customer', 'admin']}>
                        <OrdersPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/orders/:id"
                    element={
                      <ProtectedRoute roles={['customer', 'admin']}>
                        <OrderTrackingPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/profile"
                    element={
                      <ProtectedRoute>
                        <ProfilePage />
                      </ProtectedRoute>
                    }
                  />
                </Route>

                {/* Admin Routes */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute roles={['admin']}>
                      <AdminLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<AdminDashboardPage />} />
                  <Route path="orders" element={<AdminOrdersPage />} />
                  <Route path="products" element={<AdminProductsPage />} />
                  <Route path="ingredients" element={<AdminIngredientsPage />} />
                  <Route path="pricing" element={<AdminPricingPage />} />
                  <Route path="payments" element={<AdminPaymentsPage />} />
                  <Route path="users" element={<AdminUsersPage />} />
                  <Route path="reports" element={<AdminReportsPage />} />
                  <Route path="footer" element={<AdminFooterPage />} />
                  <Route path="profile" element={<ProfilePage />} />
                </Route>

                {/* Delivery Personnel Routes */}
                <Route
                  path="/delivery"
                  element={
                    <ProtectedRoute roles={['delivery', 'admin']}>
                      <DeliveryLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<DeliveryDashboardPage />} />
                  <Route path="profile" element={<ProfilePage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </OrderBuilderProvider>
        </SocketProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}
