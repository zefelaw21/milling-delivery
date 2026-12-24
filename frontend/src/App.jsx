import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { SocketProvider } from './context/SocketContext';
import { OrderBuilderProvider } from './context/OrderBuilderContext';

import ProtectedRoute from './routes/ProtectedRoute';
import LoginModal from './components/LoginModal';
import RegisterModal from './components/RegisterModal';
import CustomerLayout from './layouts/CustomerLayout';

import HomePage from './pages/customer/HomePage';
import MillBuilderPage from './pages/customer/MillBuilderPage';
import PaymentCallbackPage from './pages/customer/PaymentCallbackPage';
import OrdersPage from './pages/customer/OrdersPage';
import OrderTrackingPage from './pages/customer/OrderTrackingPage';
import ProfilePage from './pages/customer/ProfilePage';

const AdminLayout = lazy(() => import('./layouts/AdminLayout'));
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'));
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPage'));
const AdminProductsPage = lazy(() => import('./pages/admin/AdminProductsPage'));
const AdminIngredientsPage = lazy(() => import('./pages/admin/AdminIngredientsPage'));
const AdminPricingPage = lazy(() => import('./pages/admin/AdminPricingPage'));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage'));
const AdminPaymentsPage = lazy(() => import('./pages/admin/AdminPaymentsPage'));
const AdminReportsPage = lazy(() => import('./pages/admin/AdminReportsPage'));
const AdminFooterPage = lazy(() => import('./pages/admin/AdminFooterPage'));

const DeliveryLayout = lazy(() => import('./layouts/DeliveryLayout'));
const DeliveryDashboardPage = lazy(() => import('./pages/delivery/DeliveryDashboardPage'));

function RouteLoader() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-wheat-600 border-t-transparent" />
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <SocketProvider>
          <OrderBuilderProvider>
            <BrowserRouter>
              <LoginModal />
              <RegisterModal />
              <Suspense fallback={<RouteLoader />}>
              <Routes>
                {/* Public & Customer Routes */}
                <Route element={<CustomerLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/builder" element={<MillBuilderPage />} />
                  <Route path="/login" element={<Navigate to="/" replace />} />
                  <Route path="/register" element={<Navigate to="/" replace />} />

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
              </Suspense>
            </BrowserRouter>
          </OrderBuilderProvider>
        </SocketProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}
