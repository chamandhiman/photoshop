import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';

import { useAuth } from '@/auth/AuthContext';
import { isRoleAtLeast, ROLES } from '@/auth/roles';
import styles from '@/pages/Auth/AuthPages.module.css';
import { ROUTES } from '@/routes/paths';

/**
 * Route guard component for protected pages.
 * - Shows a loading placeholder while Firebase restores the session (no flicker).
 * - Redirects guests to /login, preserving their intended destination.
 * - Shows Access Denied (403) when an authenticated user lacks the required role.
 */
export function ProtectedRoute({ children, requiredRole = ROLES.USER }) {
  const { isAuthenticated, isAuthLoading, role } = useAuth();
  const location = useLocation();

  if (isAuthLoading || (isAuthenticated && !role)) {
    return (
      <div className={styles.authPage} data-testid="auth-loading-screen">
        <div className={styles.authCard}>
          <div className={styles.brandHeader}>
            <div className={styles.brandBadge}>Photoshop Studio</div>
            <h1 className={styles.title}>Verifying session</h1>
            <p className={styles.subtitle}>Checking authentication status...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    if (import.meta.env?.DEV) {
      console.info('[ProtectedRoute] Unauthenticated guest -> redirecting to /login from:', location.pathname);
    }
    return <Navigate to={ROUTES.login} state={{ from: location }} replace />;
  }

  if (!isRoleAtLeast(role, requiredRole)) {
    if (import.meta.env?.DEV) {
      console.info('[ProtectedRoute] Insufficient role -> Access Denied:', { role, requiredRole, path: location.pathname });
    }
    return (
      <div className={styles.authPage} data-testid="access-denied-screen">
        <div className={`${styles.authCard} ${styles.statusCard}`}>
          <div className={styles.brandHeader}>
            <div className={styles.brandBadge}>
              <ShieldAlert size={14} />
              <span>403 • Access Denied</span>
            </div>
            <h1 className={styles.title}>Administrator Access Required</h1>
            <p className={styles.subtitle}>
              Your current account role (<strong>{role || 'unknown'}</strong>) does not have permission to view
              this protected area.
            </p>
          </div>
          <div className={styles.actionRow}>
            <Link to={ROUTES.home} className={styles.primaryBtn}>
              Return to Photoshop Studio
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}

export default ProtectedRoute;
