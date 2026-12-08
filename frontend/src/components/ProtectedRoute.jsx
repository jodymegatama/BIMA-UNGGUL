import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ role, children }) {
  const { isAuthenticated, role: userRole, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  // Password awal (= NSM) wajib diganti sebelum masuk dashboard
  if (user?.mustChangePassword) return <Navigate to="/ganti-password" replace />;
  if (role && userRole !== role) {
    // role mismatch -> redirect by actual role
    if (userRole === 'admin') return <Navigate to="/admin" replace />;
    if (userRole === 'operator') return <Navigate to="/operator" replace />;
    if (userRole === 'pengawas') return <Navigate to="/pengawas" replace />;
    return <Navigate to="/login" replace />;
  }
  return children;
}
