import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ROLE_HOME_ROUTES, useAuth } from '@/context/AuthContext';
import { LoadingSkeleton } from '@/components/common/StateViews';

export function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, activeRole, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen p-8 bg-background">
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(activeRole)) {
    const target = ROLE_HOME_ROUTES[activeRole] || '/login';
    return <Navigate to={target} replace />;
  }

  return children;
}
