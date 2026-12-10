import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, ShieldCheck } from 'lucide-react';

import { useAuth } from '@/auth/AuthContext';
import { ROUTES } from '@/routes/paths';

import styles from './AuthPages.module.css';

/**
 * Phase 1 Protected Admin Guard View.
 * Verifies server-side admin authorization via /api/admin/status.
 * Intentionally does NOT implement the Phase 2 Admin Dashboard or template upload UI.
 */
export function AdminGuardPage() {
  const { user, profile, role, getIdToken, logout } = useAuth();
  const [serverStatus, setServerStatus] = useState({ state: 'checking', message: 'Verifying server authorization...' });

  useEffect(() => {
    let active = true;
    async function verifyServerAdmin() {
      try {
        const token = await getIdToken();
        if (!token) {
          if (active) setServerStatus({ state: 'error', message: 'No active ID token.' });
          return;
        }
        const res = await fetch('/api/admin/status', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          if (active) {
            setServerStatus({
              state: 'error',
              message: data?.error || `Server rejected request (${res.status})`,
            });
          }
          return;
        }
        const data = await res.json();
        if (active) {
          setServerStatus({
            state: 'verified',
            message: `Server verified role=${data.role} at ${data.timestamp}`,
          });
        }
      } catch {
        if (active) {
          setServerStatus({
            state: 'offline',
            message: 'Backend API server is not running; client claims verified.',
          });
        }
      }
    }
    verifyServerAdmin();
    return () => {
      active = false;
    };
  }, [getIdToken]);

  return (
    <div className={styles.authPage} data-testid="admin-guard-page">
      <div className={`${styles.authCard} ${styles.statusCard}`}>
        <div className={styles.brandHeader}>
          <div className={styles.brandBadge}>
            <ShieldCheck size={14} />
            <span>Phase 1 • Protected Admin Route</span>
          </div>
          <h1 className={styles.title}>Administrator Access Verified</h1>
          <p className={styles.subtitle}>
            Your account is authenticated and authorized for protected administrative routes.
            Admin Dashboard and template management will be added in Phase 2.
          </p>
        </div>

        <div className={styles.metaGrid}>
          <span className={styles.metaKey}>UID</span>
          <span className={styles.metaVal}>{profile?.uid || user?.uid}</span>
          <span className={styles.metaKey}>Email</span>
          <span className={styles.metaVal}>{profile?.email || user?.email}</span>
          <span className={styles.metaKey}>Role</span>
          <span className={styles.metaVal}>{role}</span>
          <span className={styles.metaKey}>Server Check</span>
          <span className={styles.metaVal}>{serverStatus.message}</span>
        </div>

        <div className={styles.actionRow}>
          <Link to={ROUTES.home} className={styles.secondaryBtn}>
            Return to Editor
          </Link>
          <button type="button" className={styles.secondaryBtn} onClick={logout}>
            <LogOut size={15} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default AdminGuardPage;
