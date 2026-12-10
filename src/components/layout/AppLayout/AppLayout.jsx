import { Outlet, useNavigation, useLocation } from 'react-router-dom';

import RouteScrollReset from '@/components/layout/RouteScrollReset';
import AnalyticsTracker from '@/components/analytics/AnalyticsTracker';
import ConsentBanner from '@/components/analytics/ConsentBanner';
import { ROUTES } from '@/routes/paths';

import styles from './AppLayout.module.css';

function AppLayout() {
  const navigation = useNavigation();
  const location = useLocation();
  const isNavigating = navigation.state === 'loading';
  const isFullBleedEditor = location.pathname === ROUTES.home;

  return (
    <div
      className={`${styles.shell} ${
        isFullBleedEditor ? styles.shellEditor : ''
      }`}
    >
      <RouteScrollReset />
      <AnalyticsTracker />

      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <main
        id="main-content"
        className={`${styles.main} ${isNavigating ? styles.mainLoading : ''} ${
          isFullBleedEditor ? styles.mainEditor : ''
        }`}
      >
        <Outlet />
      </main>
      <ConsentBanner />
    </div>
  );
}

export default AppLayout;
