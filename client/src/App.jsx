import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import api from './lib/api.js';
import { useAuthStore } from './store/authStore.js';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Toaster from './components/Toaster.jsx';
import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import StaffJoin from './pages/StaffJoin.jsx';
import CustomerMenu from './pages/customer/CustomerMenu.jsx';
import Kitchen from './pages/kitchen/Kitchen.jsx';
import Staff from './pages/staff/Staff.jsx';
import Admin from './pages/admin/Admin.jsx';
import SuperAdmin from './pages/superadmin/SuperAdmin.jsx';

export default function App() {
  const token = useAuthStore((s) => s.token);
  const setSession = useAuthStore((s) => s.setSession);

  // Refresh user + restaurant on load so role/tenant changes are picked up (401s auto-logout via the interceptor).
  useEffect(() => {
    if (!token) return;
    api
      .get('/auth/me')
      .then(({ data }) => setSession({ token, user: data.user, restaurant: data.restaurant }))
      .catch(() => {});
  }, [token, setSession]);

  return (
    <>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/join/:slug/:joinToken" element={<StaffJoin />} />
        <Route path="/r/:slug/t/:qrToken" element={<CustomerMenu />} />
        <Route
          path="/kitchen"
          element={
            <ProtectedRoute roles={['kitchen', 'admin']}>
              <Kitchen />
            </ProtectedRoute>
          }
        />
        <Route
          path="/staff"
          element={
            <ProtectedRoute roles={['staff', 'admin']}>
              <Staff />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={['admin']}>
              <Admin />
            </ProtectedRoute>
          }
        />
        <Route
          path="/super-admin"
          element={
            <ProtectedRoute roles={['superadmin']}>
              <SuperAdmin />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster />
    </>
  );
}
