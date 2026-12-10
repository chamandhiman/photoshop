import { useEffect, useState } from 'react';

import {
  getAnalyticsConsent,
  setAnalyticsConsent,
  subscribeAnalyticsConsent,
} from '@/utils/firstPartyAnalytics';

import styles from './ConsentBanner.module.css';

export function ConsentBanner() {
  const [consent, setConsent] = useState(() => getAnalyticsConsent());

  useEffect(() => {
    return subscribeAnalyticsConsent(setConsent);
  }, []);

  if (consent !== null) return null;

  return (
    <aside
      className={styles.consentBanner}
      role="dialog"
      aria-label="Analytics consent"
      data-testid="analytics-consent-banner"
    >
      <p className={styles.title}>Privacy-first analytics</p>
      <p className={styles.text}>
        Allow pseudonymous usage analytics (no raw IPs, no document content) to help improve
        Photoshop Studio?
      </p>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.declineBtn}
          onClick={() => setAnalyticsConsent('denied')}
          data-testid="consent-decline-btn"
        >
          Decline
        </button>
        <button
          type="button"
          className={styles.acceptBtn}
          onClick={() => setAnalyticsConsent('granted')}
          data-testid="consent-accept-btn"
        >
          Accept
        </button>
      </div>
    </aside>
  );
}

export default ConsentBanner;
