import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';

import {
  getAnalyticsConsent,
  setAnalyticsConsent,
  subscribeAnalyticsConsent,
} from '@/utils/firstPartyAnalytics';

import styles from './ConsentBanner.module.css';

export function ConsentBanner() {
  const [consent, setConsent] = useState(() => getAnalyticsConsent());

  useEffect(() => {
    setConsent(getAnalyticsConsent());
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
      <div className={styles.header}>
        <div className={styles.iconBadge} aria-hidden="true">
          <ShieldCheck size={16} strokeWidth={2} />
        </div>
        <div className={styles.copy}>
          <h2 className={styles.title}>Your privacy matters</h2>
          <p className={styles.text}>
            Help us improve Photoshop Studio with anonymous usage analytics. We never collect your
            IP address or document content.
          </p>
        </div>
      </div>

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
          Accept analytics
        </button>
      </div>
    </aside>
  );
}

export default ConsentBanner;
