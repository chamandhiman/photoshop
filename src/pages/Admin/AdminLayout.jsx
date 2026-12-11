import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  FolderKanban,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';

import { useAuth } from '@/auth/AuthContext';
import CloudStatusBadge from '@/components/common/CloudStatusBadge';
import { ROUTES } from '@/routes/paths';

import styles from './AdminLayout.module.css';

export function AdminLayout() {
  const { user, profile, role, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navClass = ({ isActive }) =>
    `${styles.navItem} ${isActive ? styles.navItemActive : ''}`;

  return (
    <div className={styles.shell} data-testid="admin-layout">
      <aside
        className={`${styles.sidebar} ${
          mobileMenuOpen ? styles.sidebarOpen : ''
        }`}
        aria-label="Admin navigation"
      >
        <div className={styles.sidebarHeader}>
          <div className={styles.brand}>
            <div className={styles.brandIcon}>
              <ShieldCheck size={16} />
            </div>
            <div>
              <div className={styles.brandTitle}>Photoshop Studio</div>
              <div className={styles.brandSub}>Admin Console</div>
            </div>
          </div>
          <button
            type="button"
            className={styles.mobileCloseBtn}
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        <nav className={styles.nav}>
          <NavLink
            to={ROUTES.admin}
            end
            className={navClass}
            onClick={() => setMobileMenuOpen(false)}
          >
            <LayoutDashboard size={16} />
            <span>Overview</span>
          </NavLink>
          <NavLink
            to={ROUTES.adminTemplates}
            className={navClass}
            onClick={() => setMobileMenuOpen(false)}
          >
            <Layers size={16} />
            <span>Templates</span>
          </NavLink>
          <NavLink
            to={ROUTES.adminCategories}
            className={navClass}
            onClick={() => setMobileMenuOpen(false)}
          >
            <FolderKanban size={16} />
            <span>Categories</span>
          </NavLink>
          <NavLink
            to={ROUTES.adminAnalytics}
            className={navClass}
            onClick={() => setMobileMenuOpen(false)}
          >
            <BarChart3 size={16} />
            <span>Analytics</span>
          </NavLink>
          <div className={styles.navItemDisabled} title="User management coming in Phase 4B">
            <Users size={16} />
            <span>Users</span>
            <span className={styles.soonTag}>Soon</span>
          </div>

          <div className={styles.navDivider} />

          <Link
            to={ROUTES.home}
            className={styles.navItem}
            onClick={() => setMobileMenuOpen(false)}
          >
            <ArrowLeft size={16} />
            <span>Return to Editor</span>
          </Link>
        </nav>

        <div className={styles.sidebarFooter}>
          <CloudStatusBadge />
          <div className={styles.userCard}>
            <div className={styles.userAvatar}>
              {(profile?.displayName || user?.email || 'A')[0].toUpperCase()}
            </div>
            <div className={styles.userMeta}>
              <div className={styles.userEmail}>
                {profile?.email || user?.email}
              </div>
              <div className={styles.userRole}>{role || 'admin'}</div>
            </div>
          </div>
          <button type="button" className={styles.logoutBtn} onClick={logout}>
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div
          className={styles.backdrop}
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className={styles.contentWrap}>
        <div className={styles.mobileBar}>
          <button
            type="button"
            className={styles.mobileMenuBtn}
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open admin menu"
          >
            <Menu size={18} />
            <span>Admin Menu</span>
          </button>
          <span className={styles.mobileBrand}>Admin Console</span>
        </div>

        <div className={styles.mainContent}>
          <Outlet />
        </div>
      </div>
    </div>
  );
}

export default AdminLayout;
