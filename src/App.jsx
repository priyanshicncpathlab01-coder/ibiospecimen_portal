import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import DemoModeBanner from './components/DemoModeBanner';
import AppRoutes from './routes/AppRoutes';

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <DemoModeBanner />
        <AppRoutes />
      </AuthProvider>
    </ToastProvider>
  );
}
