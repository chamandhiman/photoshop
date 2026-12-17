import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  Layers,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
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
  const [tabletExpanded, setTabletExpanded] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const navClass = ({ isActive }) =>
    `${styles.navItem} ${isActive ? styles.navItemActive : ''}`;

  const bottomNavClass = ({ isActive }) =>
    `${styles.bottomNavItem} ${isActive ? styles.bottomNavItemActive : ''}`;

  const displayEmail = profile?.email || user?.email || '';
  const avatarChar = (profile?.displayName || user?.email || 'A')[0].toUpperCase();

  return (
    <div className={styles.shell} data-testid="admin-layout">
      <aside
        className={`${styles.sidebar} ${
          tabletExpanded ? styles.sidebarTabletExpanded : ''
        }`}
        aria-label="Admin navigation"
      >
        <div className={styles.sidebarHeader}>
          <div className={styles.brand}>
            <div className={styles.brandIcon}>
              <ShieldCheck size={16} />
            </div>
            <div className={styles.brandText}>
              <div className={styles.brandTitle}>Photoshop Studio</div>
              <div className={styles.brandSub}>Admin Console</div>
            </div>
          </div>
          <button
            type="button"
            className={styles.tabletExpandBtn}
            onClick={() => setTabletExpanded((prev) => !prev)}
            aria-label={tabletExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
            title={tabletExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
            data-testid="admin-tablet-sidebar-toggle"
          >
            {tabletExpanded ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
          </button>
        </div>

        <nav className={styles.nav}>
          <NavLink to={ROUTES.admin} end className={navClass} title="Overview">
            <LayoutDashboard size={17} />
            <span className={styles.navLabel}>Overview</span>
          </NavLink>
          <NavLink to={ROUTES.adminTemplates} className={navClass} title="Templates">
            <Layers size={17} />
            <span className={styles.navLabel}>Templates</span>
          </NavLink>
          <NavLink to={ROUTES.adminCategories} className={navClass} title="Categories">
            <FolderKanban size={17} />
            <span className={styles.navLabel}>Categories</span>
          </NavLink>
          <NavLink to={ROUTES.adminAnalytics} className={navClass} title="Analytics">
            <BarChart3 size={17} />
            <span className={styles.navLabel}>Analytics</span>
          </NavLink>
          <div className={styles.navItemDisabled} title="User management coming in Phase 4B">
            <Users size={17} />
            <span className={styles.navLabel}>Users</span>
            <span className={styles.soonTag}>Soon</span>
          </div>

          <div className={styles.navDivider} />

          <Link to={ROUTES.home} className={styles.navItem} title="Return to Editor">
            <ArrowLeft size={17} />
            <span className={styles.navLabel}>Return to Editor</span>
          </Link>
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.footerStatusWrap}>
            <CloudStatusBadge />
          </div>
          <div className={styles.userCard}>
            <div className={styles.userAvatar}>{avatarChar}</div>
            <div className={styles.userMeta}>
              <div className={styles.userEmail}>{displayEmail}</div>
              <div className={styles.userRole}>{role || 'admin'}</div>
            </div>
          </div>
          <button type="button" className={styles.logoutBtn} onClick={logout} title="Sign Out">
            <LogOut size={14} />
            <span className={styles.logoutLabel}>Sign Out</span>
          </button>
        </div>
      </aside>

      {tabletExpanded && (
        <div
          className={styles.tabletBackdrop}
          onClick={() => setTabletExpanded(false)}
          aria-hidden="true"
        />
      )}

      <div className={styles.contentWrap}>
        <div className={styles.mainContent}>
          <Outlet />
        </div>
      </div>

      {/* Mobile Fixed Bottom Navigation (< 768px) */}
      <nav
        className={styles.bottomNav}
        aria-label="Mobile admin navigation"
        data-testid="admin-mobile-bottom-nav"
      >
        <NavLink to={ROUTES.admin} end className={bottomNavClass} onClick={() => setMoreOpen(false)}>
          <LayoutDashboard size={20} />
          <span>Overview</span>
        </NavLink>
        <NavLink
          to={ROUTES.adminTemplates}
          className={bottomNavClass}
          onClick={() => setMoreOpen(false)}
        >
          <Layers size={20} />
          <span>Templates</span>
        </NavLink>
        <NavLink
          to={ROUTES.adminCategories}
          className={bottomNavClass}
          onClick={() => setMoreOpen(false)}
        >
          <FolderKanban size={20} />
          <span>Categories</span>
        </NavLink>
        <NavLink
          to={ROUTES.adminAnalytics}
          className={bottomNavClass}
          onClick={() => setMoreOpen(false)}
        >
          <BarChart3 size={20} />
          <span>Analytics</span>
        </NavLink>
        <button
          type="button"
          className={`${styles.bottomNavItem} ${moreOpen ? styles.bottomNavItemActive : ''}`}
          onClick={() => setMoreOpen((prev) => !prev)}
          aria-expanded={moreOpen}
          aria-controls="admin-more-sheet"
          data-testid="admin-mobile-more-btn"
        >
          <MoreHorizontal size={20} />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile More Bottom Sheet */}
      {moreOpen && (
        <div
          className={styles.moreBackdrop}
          onClick={() => setMoreOpen(false)}
          data-testid="admin-more-backdrop"
        >
          <div
            id="admin-more-sheet"
            className={styles.moreSheet}
            role="dialog"
            aria-modal="true"
            aria-label="More admin options"
            onClick={(e) => e.stopPropagation()}
            data-testid="admin-more-sheet"
          >
            <div className={styles.moreHeader}>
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
                className={styles.moreCloseBtn}
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.moreUserBox}>
              <div className={styles.userAvatar}>{avatarChar}</div>
              <div className={styles.userMeta}>
                <div className={styles.userEmail}>{displayEmail}</div>
                <div className={styles.userRole}>{role || 'admin'}</div>
              </div>
              <CloudStatusBadge />
            </div>

            <div className={styles.moreActions}>
              <div className={styles.navItemDisabled} title="User management coming in Phase 4B">
                <Users size={17} />
                <span>Users</span>
                <span className={styles.soonTag}>Soon</span>
              </div>

              <Link
                to={ROUTES.home}
                className={styles.moreActionLink}
                onClick={() => setMoreOpen(false)}
                data-testid="admin-more-return-editor"
              >
                <ArrowLeft size={17} />
                <span>Return to Editor</span>
              </Link>

              <button
                type="button"
                className={styles.logoutBtn}
                onClick={() => {
                  setMoreOpen(false);
                  logout();
                }}
                data-testid="admin-more-signout"
              >
                <LogOut size={15} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminLayout;
