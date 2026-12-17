import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  CheckCircle2,
  FileEdit,
  FolderKanban,
  FolderPlus,
  Layers,
  Plus,
  UserPlus,
  Users,
} from 'lucide-react';

import { useAuth } from '@/auth/AuthContext';
import CloudStatusBadge from '@/components/common/CloudStatusBadge';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { apiRequest } from '@/services/apiClient';
import { EDITABLE_TEMPLATES } from '@/pages/EditImagePage/utils/editableTemplates';
import { ROUTES } from '@/routes/paths';

import styles from './AdminConsole.module.css';

function formatDate(ms) {
  if (!ms) return '—';
  try {
    return new Date(ms).toLocaleDateString();
  } catch {
    return '—';
  }
}

export function AdminOverviewPage() {
  useDocumentTitle('Admin Overview • Photoshop Studio');
  const { getIdToken } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Authentication required.');
      const json = await apiRequest('/api/admin/overview', {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      });
      setData(json);
    } catch (err) {
      setError(err?.message || 'Failed to load admin overview.');
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const builtInCount = EDITABLE_TEMPLATES.length;
  const k = data?.kpis || {};
  const unavailable = Boolean(error && !data);
  const totalTemplates = builtInCount + Number(k.customTemplatesTotal || 0);
  const publishedTemplates = builtInCount + Number(k.customTemplatesPublished || 0);
  const draftTemplates = Number(k.customTemplatesDraft || 0);

  const kpiCards = [
    { label: 'Total Registered Users', value: loading ? '…' : unavailable ? '—' : Number(k.totalUsers || 0).toLocaleString(), icon: Users },
    { label: 'Total Templates', value: loading ? '…' : unavailable ? `${builtInCount}+` : totalTemplates.toLocaleString(), icon: Layers },
    { label: 'Published Templates', value: loading ? '…' : unavailable ? `${builtInCount}+` : publishedTemplates.toLocaleString(), icon: CheckCircle2 },
    { label: 'Draft Templates', value: loading ? '…' : unavailable ? '—' : draftTemplates.toLocaleString(), icon: FileEdit },
    { label: 'Total Cloud Projects', value: loading ? '…' : unavailable ? '—' : Number(k.totalCloudProjects || 0).toLocaleString(), icon: FolderKanban },
    { label: 'New Users (30d)', value: loading ? '…' : unavailable ? '—' : Number(k.newUsers30d || 0).toLocaleString(), icon: UserPlus },
  ];

  return (
    <div className={styles.page} data-testid="admin-overview-page">
      <header className={styles.header}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
            <h1 className={styles.title}>Admin Overview</h1>
            <div className={styles.mobileStatusRow}>
              <CloudStatusBadge />
            </div>
          </div>
          <p className={styles.subtitle}>
            Manage templates, categories, registered users, and platform activity.
          </p>
        </div>
        <div className={styles.headerActions}>
          <Link to={ROUTES.adminTemplatesNew} className={styles.primaryBtn}>
            <Plus size={15} />
            <span>Add New Template</span>
          </Link>
        </div>
      </header>

      {error && (
        <div className={styles.errorBanner} role="alert" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <span>{error}</span>
          <button type="button" className={styles.secondaryBtn} onClick={loadOverview}>
            Retry
          </button>
        </div>
      )}

      <section className={styles.kpiGrid6} aria-label="Platform metrics">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className={styles.kpiCard}>
              <div className={styles.kpiTop}>
                <div className={styles.kpiIcon}>
                  <Icon size={16} />
                </div>
              </div>
              <div className={styles.kpiValue}>{card.value}</div>
              <div className={styles.kpiLabel}>{card.label}</div>
            </div>
          );
        })}
      </section>

      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>Quick Actions</h2>
        </div>
        <div className={styles.quickGrid}>
          <Link to={ROUTES.adminTemplatesNew} className={styles.quickCard}>
            <div className={styles.kpiIcon}>
              <Plus size={16} />
            </div>
            <div>
              <div className={styles.quickTitle}>Add New Template</div>
              <div className={styles.quickSub}>Upload JPG & native project</div>
            </div>
          </Link>
          <Link to={ROUTES.adminTemplates} className={styles.quickCard}>
            <div className={styles.kpiIcon}>
              <Layers size={16} />
            </div>
            <div>
              <div className={styles.quickTitle}>Manage Templates</div>
              <div className={styles.quickSub}>Edit, publish, or delete</div>
            </div>
          </Link>
          <Link to={ROUTES.adminCategories} className={styles.quickCard}>
            <div className={styles.kpiIcon}>
              <FolderPlus size={16} />
            </div>
            <div>
              <div className={styles.quickTitle}>Manage Categories</div>
              <div className={styles.quickSub}>Organize template library</div>
            </div>
          </Link>
          <Link to={ROUTES.adminAnalytics} className={styles.quickCard}>
            <div className={styles.kpiIcon}>
              <BarChart3 size={16} />
            </div>
            <div>
              <div className={styles.quickTitle}>View Analytics</div>
              <div className={styles.quickSub}>Traffic & user activity</div>
            </div>
          </Link>
        </div>
      </section>

      <section className={styles.twoColGrid}>
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>Recent Registrations</h2>
          </div>
          <div className={styles.desktopTableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Subscription</th>
                  <th>Joined</th>
                </tr>
              </thead>
              <tbody>
                {!data?.recentRegistrations?.length ? (
                  <tr>
                    <td colSpan={5} className={styles.emptyCell}>
                      {loading ? 'Loading registrations...' : 'No registered users found.'}
                    </td>
                  </tr>
                ) : (
                  data.recentRegistrations.map((u) => (
                    <tr key={u.uid}>
                      <td>{u.displayName || '—'}</td>
                      <td>{u.email || '—'}</td>
                      <td>
                        <span className={styles.pillDraft}>{u.role}</span>
                      </td>
                      <td>
                        <span className={styles.pillMuted}>{u.subscriptionStatus}</span>
                      </td>
                      <td>{formatDate(u.createdAtMs)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className={styles.mobileCardList} data-testid="mobile-recent-registrations">
            {!data?.recentRegistrations?.length ? (
              <div className={styles.emptyCell}>
                {loading ? 'Loading registrations...' : 'No registered users found.'}
              </div>
            ) : (
              data.recentRegistrations.map((u) => (
                <div key={u.uid} className={styles.mobileCardItem}>
                  <div className={styles.mobileCardTop}>
                    <strong>{u.displayName || '—'}</strong>
                    <span className={styles.pillDraft}>{u.role}</span>
                  </div>
                  <div className={styles.mobileCardMeta}>{u.email || '—'}</div>
                  <div className={styles.mobileCardTop}>
                    <span className={styles.pillMuted}>{u.subscriptionStatus}</span>
                    <span className={styles.mobileCardMeta}>{formatDate(u.createdAtMs)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>Recently Added Templates</h2>
            <Link to={ROUTES.adminTemplates} className={styles.cardLink}>
              View All →
            </Link>
          </div>
          {!data?.recentTemplates?.length ? (
            <div className={styles.emptyCell}>
              No custom templates uploaded yet. {builtInCount} built-in Studio templates are active.
            </div>
          ) : (
            <div className={styles.recentTplList}>
              {data.recentTemplates.map((t) => (
                <div key={t.id} className={styles.recentTplItem}>
                  <div className={styles.recentTplLeft}>
                    <div className={styles.thumbMini}>
                      {t.thumbnailUrl ? (
                        <img src={t.thumbnailUrl} alt={t.name} />
                      ) : (
                        <Layers size={16} color="#64748b" />
                      )}
                    </div>
                    <div>
                      <div className={styles.tplTitle}>{t.name}</div>
                      <div className={styles.tplMeta}>
                        {t.category} · {t.width} × {t.height} px · {formatDate(t.createdAtMs)}
                      </div>
                    </div>
                  </div>
                  <span className={t.status === 'published' ? styles.pillPublished : styles.pillDraft}>
                    {t.status === 'published' ? 'Published' : 'Draft'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default AdminOverviewPage;
