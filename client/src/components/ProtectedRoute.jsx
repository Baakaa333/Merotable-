import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore.js';

export default function ProtectedRoute({ roles, children }) {
  const { token, user } = useAuthStore();
  const location = useLocation();
  const targetRole = roles[0] || '';
  const loginUrl = targetRole ? `/login?role=${targetRole}` : '/login';

  if (!token || !user) {
    return <Navigate to={loginUrl} replace state={{ from: location.pathname }} />;
  }
  if (!roles.includes(user.role)) {
    return (
      <Navigate
        to={loginUrl}
        replace
        state={{
          from: location.pathname,
          switchReason: `You are signed in as ${user.role}. Sign in as ${roles.join(' or ')} to access ${location.pathname}.`,
        }}
      />
    );
  }
  return children;
}
