import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute, { HomeRedirect } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ConfirmProvider } from './context/ConfirmContext';
import { ToastProvider } from './context/ToastContext';
import LoginPage from './pages/LoginPage';
import NotFoundPage from './pages/NotFoundPage';
import AdminRequestDetailPage from './pages/admin/AdminRequestDetailPage';
import ManageRequestsPage from './pages/admin/ManageRequestsPage';
import NewRequestPage from './pages/admin/NewRequestPage';
import UploadRequestsPage from './pages/admin/UploadRequestsPage';
import SupplierDashboardPage from './pages/supplier/SupplierDashboardPage';
import SupplierRequestDetailPage from './pages/supplier/SupplierRequestDetailPage';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <ConfirmProvider>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/" element={<HomeRedirect />} />

              <Route element={<ProtectedRoute />}>
                <Route element={<Layout />}>
                  <Route element={<ProtectedRoute roles={['admin']} />}>
                    <Route path="/admin/upload" element={<UploadRequestsPage />} />
                    <Route path="/admin/new" element={<NewRequestPage />} />
                    <Route path="/admin/requests" element={<ManageRequestsPage />} />
                    <Route path="/admin/requests/:id" element={<AdminRequestDetailPage />} />
                  </Route>
                  <Route element={<ProtectedRoute roles={['supplier']} />}>
                    <Route path="/supplier" element={<SupplierDashboardPage />} />
                    <Route path="/supplier/requests/:id" element={<SupplierRequestDetailPage />} />
                  </Route>
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Route>
            </Routes>
          </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
