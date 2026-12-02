import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PageSplashLoader } from './BrandLoader';

export function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <PageSplashLoader label="Verifying credentials and permissions..." />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === 'ORGANIZER' ? '/organizer' : '/'} replace />;
  }

  return children;
}
