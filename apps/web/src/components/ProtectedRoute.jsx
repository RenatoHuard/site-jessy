
import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext.jsx';

const ProtectedRoute = ({
  children,
  requireAdmin = false,
  requireMember = false,
  requireRpMember = false,
}) => {
  const { isAuthenticated, isRealAdmin, isJrMember, isRpMember, isRpAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse text-accent font-medium">Carregando...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requireAdmin && !isRealAdmin) {
    return <Navigate to="/" replace />;
  }

  // RP member area: requires rp_member or rp_admin
  if (requireRpMember && !isRpMember && !isRpAdmin) {
    return <Navigate to="/respira-preta" replace />;
  }

  // JR member area: requires jr_member or admin
  if (requireMember && !isJrMember && !isRealAdmin) {
    return <Navigate to="/" replace />;
  }

  return children;
};

export default ProtectedRoute;
