import { useEffect, useState } from 'react';
import { AlertTriangle, Cloud, CloudOff, RefreshCw } from 'lucide-react';

import {
  getCloudConnectionState,
  probeBackendHealth,
  subscribeCloudConnection,
} from '@/services/apiClient';

import styles from './CloudStatusBadge.module.css';

export function CloudStatusBadge({ hideWhenHealthy = false }) {
  const [conn, setConn] = useState(() => getCloudConnectionState());
  const [probing, setProbing] = useState(false);

  useEffect(() => {
    return subscribeCloudConnection(setConn);
  }, []);

  if (conn.status === 'unknown') return null;
  if (hideWhenHealthy && conn.status === 'connected') return null;

  const handleRetry = async () => {
    if (probing) return;
    setProbing(true);
    try {
      await probeBackendHealth();
    } catch {
      // Connection state is updated automatically by apiClient
    } finally {
      setProbing(false);
    }
  };

  if (conn.status === 'connected') {
    return (
      <div className={`${styles.badge} ${styles.connected}`} role="status" aria-live="polite">
        <Cloud size={13} />
        <span>Cloud connected</span>
      </div>
    );
  }

  if (conn.status === 'connecting') {
    return (
      <div className={`${styles.badge} ${styles.connecting}`} role="status" aria-live="polite">
        <RefreshCw size={13} className={styles.spin} />
        <span>Reconnecting...</span>
      </div>
    );
  }

  if (conn.status === 'config_error') {
    return (
      <div className={`${styles.badge} ${styles.configError}`} role="alert">
        <AlertTriangle size={13} />
        <span>Cloud configuration required</span>
      </div>
    );
  }

  return (
    <div className={`${styles.badge} ${styles.disconnected}`} role="status" aria-live="polite">
      <CloudOff size={13} />
      <span>Cloud unavailable</span>
      <button
        type="button"
        className={styles.retryBtn}
        onClick={handleRetry}
        disabled={probing}
      >
        {probing ? 'Retrying...' : 'Retry'}
      </button>
    </div>
  );
}

export default CloudStatusBadge;
