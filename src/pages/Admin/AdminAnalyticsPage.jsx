import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Globe,
  Laptop,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';

import { useAuth } from '@/auth/AuthContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { apiRequest } from '@/services/apiClient';

import styles from './AdminAnalyticsPage.module.css';

const DATE_PRESETS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: '90d', label: 'Last 90 days' },
  { id: 'custom', label: 'Custom' },
];

const VISITOR_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'guests', label: 'Guests' },
  { id: 'registered', label: 'Registered' },
  { id: 'new', label: 'New' },
  { id: 'returning', label: 'Returning' },
];

function formatDuration(sec) {
  const n = Math.max(0, Math.round(Number(sec || 0)));
  const m = Math.floor(n / 60);
  const s = n % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function formatDateTime(ts) {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleString();
  } catch {
    return '—';
  }
}

function formatChange(pct) {
  if (pct === null || pct === undefined) return { text: '—', dir: 'flat' };
  const val = Number(pct);
  if (val > 0) return { text: `+${val}%`, dir: 'up' };
  if (val < 0) return { text: `${val}%`, dir: 'down' };
  return { text: '0%', dir: 'flat' };
}

function TrafficSvgChart({ series, metric }) {
  const width = 760;
  const height = 220;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 34;

  const points = useMemo(() => {
    if (!Array.isArray(series) || series.length === 0) return [];
    const values = series.map((item) => Number(item?.[metric] || 0));
    const maxVal = Math.max(1, ...values);
    const innerW = width - padL - padR;
    const innerH = height - padT - padB;
    return series.map((item, idx) => {
      const x =
        series.length === 1
          ? padL + innerW / 2
          : padL + (idx / (series.length - 1)) * innerW;
      const val = Number(item?.[metric] || 0);
      const y = padT + innerH - (val / maxVal) * innerH;
      return { x, y, val, label: item.label };
    });
  }, [series, metric]);

  if (!points.length) {
    return <div className={styles.emptyChart}>No traffic data in this period yet.</div>;
  }

  const maxVal = Math.max(1, ...points.map((p) => p.val));
  const linePath = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${height - padB} L ${points[0].x} ${height - padB} Z`;

  const stepLabel = Math.max(1, Math.ceil(points.length / 7));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={styles.chartSvg}
      role="img"
      aria-label={`Traffic chart for ${metric}`}
    >
      <defs>
        <linearGradient id="analyticsAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
        const y = padT + (height - padT - padB) * (1 - ratio);
        const tick = Math.round(maxVal * ratio);
        return (
          <g key={ratio}>
            <line
              x1={padL}
              y1={y}
              x2={width - padR}
              y2={y}
              stroke="rgba(148,163,184,0.14)"
              strokeDasharray="3 3"
            />
            <text
              x={padL - 8}
              y={y + 4}
              textAnchor="end"
              fill="#94a3b8"
              fontSize="10"
            >
              {tick}
            </text>
          </g>
        );
      })}

      <path d={areaPath} fill="url(#analyticsAreaGrad)" />
      <path d={linePath} fill="none" stroke="#a78bfa" strokeWidth="2.4" strokeLinecap="round" />

      {points.map((p, idx) => (
        <g key={p.label}>
          <circle cx={p.x} cy={p.y} r="3.2" fill="#c4b5fd" stroke="#1e1b4b" strokeWidth="1.2">
            <title>{`${p.label}: ${p.val}`}</title>
          </circle>
          {(idx % stepLabel === 0 || idx === points.length - 1) && (
            <text
              x={p.x}
              y={height - 10}
              textAnchor="middle"
              fill="#94a3b8"
              fontSize="10"
            >
              {p.label.length > 7 ? p.label.slice(5) : p.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

function BreakdownBars({ items, emptyText = 'No data recorded.' }) {
  if (!Array.isArray(items) || items.length === 0) {
    return <div className={styles.emptySmall}>{emptyText}</div>;
  }
  const total = items.reduce((s, item) => s + Number(item.count || 0), 0) || 1;
  return (
    <div className={styles.barList}>
      {items.slice(0, 8).map((item) => {
        const pct = Math.round((Number(item.count || 0) / total) * 100);
        return (
          <div key={item.name} className={styles.barRow}>
            <div className={styles.barHeader}>
              <span className={styles.barName}>{item.name || 'Unknown'}</span>
              <span className={styles.barVal}>
                {item.count} ({pct}%)
              </span>
            </div>
            <div className={styles.barTrack}>
              <div className={styles.barFill} style={{ width: `${Math.max(3, pct)}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function AdminAnalyticsPage() {
  useDocumentTitle('Analytics • Admin Console');
  const { getIdToken } = useAuth();

  const [preset, setPreset] = useState('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [granularity, setGranularity] = useState('daily');
  const [chartMetric, setChartMetric] = useState('visitors');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [overview, setOverview] = useState(null);
  const [traffic, setTraffic] = useState([]);
  const [live, setLive] = useState(null);
  const [liveError, setLiveError] = useState(false);
  const [liveUpdatedAt, setLiveUpdatedAt] = useState(null);
  const [pages, setPages] = useState([]);
  const [geography, setGeography] = useState({ countries: [], cities: [] });
  const [devices, setDevices] = useState({ devices: [], browsers: [], os: [], sources: [] });

  const [visitorFilter, setVisitorFilter] = useState('all');
  const [visitorSearch, setVisitorSearch] = useState('');
  const [visitorSortBy, setVisitorSortBy] = useState('lastVisitAt');
  const [visitorSortDir, setVisitorSortDir] = useState('desc');
  const [visitorPage, setVisitorPage] = useState(1);
  const [visitorsData, setVisitorsData] = useState({ total: 0, visitors: [] });
  const [selectedVisitorDetail, setSelectedVisitorDetail] = useState(null);

  const [activityPage, setActivityPage] = useState(1);
  const [activityData, setActivityData] = useState({ total: 0, events: [] });

  const [retentionDays, setRetentionDays] = useState(90);
  const [retentionStatus, setRetentionStatus] = useState('');

  const buildRangeQuery = useCallback(() => {
    const params = new URLSearchParams({ range: preset });
    if (preset === 'custom' && customStart && customEnd) {
      params.set('start', customStart);
      params.set('end', customEnd);
    }
    return params.toString();
  }, [preset, customStart, customEnd]);

  const fetchJson = useCallback(
    async (url, options = {}) => {
      const token = await getIdToken();
      if (!token) throw new Error('Authentication required.');
      return apiRequest(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          ...(options.headers || {}),
        },
      });
    },
    [getIdToken]
  );

  const loadDashboard = useCallback(async () => {
    if (preset === 'custom' && (!customStart || !customEnd)) return;
    setLoading(true);
    setError('');
    try {
      const rq = buildRangeQuery();
      const [ov, tr, lv, pg, geo, dev, ret] = await Promise.all([
        fetchJson(`/api/admin/analytics/overview?${rq}`),
        fetchJson(`/api/admin/analytics/traffic?${rq}&granularity=${granularity}`),
        fetchJson('/api/admin/analytics/live'),
        fetchJson(`/api/admin/analytics/pages?${rq}`),
        fetchJson(`/api/admin/analytics/geography?${rq}`),
        fetchJson(`/api/admin/analytics/devices?${rq}`),
        fetchJson('/api/admin/analytics/retention'),
      ]);
      setOverview(ov);
      setTraffic(tr.series || []);
      setLive(lv);
      setLiveError(false);
      setLiveUpdatedAt(lv?.updatedAt || Date.now());
      setPages(pg.pages || []);
      setGeography(geo);
      setDevices(dev);
      if (ret?.retentionDays) setRetentionDays(ret.retentionDays);
    } catch (err) {
      setError(err?.message || 'Failed to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [preset, customStart, customEnd, granularity, buildRangeQuery, fetchJson]);

  const loadVisitors = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        filter: visitorFilter,
        search: visitorSearch,
        sortBy: visitorSortBy,
        sortDir: visitorSortDir,
        page: String(visitorPage),
        limit: '10',
      });
      const data = await fetchJson(`/api/admin/analytics/visitors?${params.toString()}`);
      setVisitorsData(data);
    } catch {
      // Surface main error banner if dashboard load failed
    }
  }, [visitorFilter, visitorSearch, visitorSortBy, visitorSortDir, visitorPage, fetchJson]);

  const loadActivity = useCallback(async () => {
    if (preset === 'custom' && (!customStart || !customEnd)) return;
    try {
      const rq = buildRangeQuery();
      const data = await fetchJson(
        `/api/admin/analytics/activity?${rq}&page=${activityPage}&limit=10`
      );
      setActivityData(data);
    } catch {
      // ignore secondary error
    }
  }, [preset, customStart, customEnd, activityPage, buildRangeQuery, fetchJson]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    loadVisitors();
  }, [loadVisitors]);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  // Auto-refresh live visitor count every 15s and clean up on unmount
  useEffect(() => {
    let active = true;
    const timer = setInterval(() => {
      fetchJson('/api/admin/analytics/live')
        .then((lv) => {
          if (!active) return;
          setLive(lv);
          setLiveError(false);
          setLiveUpdatedAt(lv?.updatedAt || Date.now());
        })
        .catch(() => {
          if (active) setLiveError(true);
        });
    }, 15_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [fetchJson]);

  const handleSortVisitors = (field) => {
    if (visitorSortBy === field) {
      setVisitorSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setVisitorSortBy(field);
      setVisitorSortDir('desc');
    }
    setVisitorPage(1);
  };

  const handleInspectVisitor = async (visitorId) => {
    try {
      const detail = await fetchJson(`/api/admin/analytics/visitors/${encodeURIComponent(visitorId)}`);
      setSelectedVisitorDetail(detail);
    } catch (err) {
      setError(err?.message || 'Failed to load visitor details.');
    }
  };

  const handleSaveRetention = async () => {
    setRetentionStatus('Saving...');
    try {
      const res = await fetchJson('/api/admin/analytics/retention', {
        method: 'POST',
        body: JSON.stringify({ retentionDays: Number(retentionDays) }),
      });
      setRetentionDays(res.retentionDays);
      setRetentionStatus(`Saved: ${res.retentionDays} days`);
    } catch (err) {
      setRetentionStatus(err?.message || 'Save failed');
    }
  };

  const handleCleanup = async () => {
    setRetentionStatus('Running cleanup...');
    try {
      const res = await fetchJson('/api/admin/analytics/cleanup', { method: 'POST' });
      setRetentionStatus(
        `Deleted ${res.deletedCount} expired records (cutoff ${res.cutoffDate})${
          res.hasMore ? ' — more expired records remain; run cleanup again.' : ''
        }`
      );
      loadDashboard();
      loadVisitors();
      loadActivity();
    } catch (err) {
      setRetentionStatus(err?.message || 'Cleanup failed');
    }
  };

  const kpis = overview?.kpis || {};
  const kpiCards = [
    { key: 'totalVisitors', label: 'Total Visitors', icon: Users, data: kpis.totalVisitors },
    { key: 'uniqueVisitors', label: 'Unique Visitors', icon: UserCheck, data: kpis.uniqueVisitors },
    { key: 'totalPageViews', label: 'Total Page Views', icon: Eye, data: kpis.totalPageViews },
    { key: 'totalSessions', label: 'Total Sessions', icon: Activity, data: kpis.totalSessions },
    { key: 'loggedInVisitors', label: 'Logged-in Users', icon: Shield, data: kpis.loggedInVisitors },
    { key: 'guestVisitors', label: 'Guest Visitors', icon: Globe, data: kpis.guestVisitors },
    {
      key: 'avgSessionDurationSec',
      label: 'Avg. Session Duration',
      icon: Clock,
      data: kpis.avgSessionDurationSec,
      format: formatDuration,
    },
    { key: 'returningVisitors', label: 'Returning Visitors', icon: RefreshCw, data: kpis.returningVisitors },
  ];

  const totalVisitorPages = Math.max(1, Math.ceil((visitorsData.total || 0) / 10));
  const totalActivityPages = Math.max(1, Math.ceil((activityData.total || 0) / 10));

  return (
    <div className={styles.page} data-testid="admin-analytics-page">
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Analytics Overview</h1>
          <p className={styles.subtitle}>
            Privacy-conscious first-party traffic, session, and studio activity metrics.
          </p>
        </div>

        <div className={styles.headerActions}>
          <div className={styles.liveBadge} title="Active within the last 5 minutes (estimate)">
            <span className={styles.liveDot} />
            <span>
              {liveError
                ? 'Live unavailable'
                : `${live?.activeCount ?? overview?.liveActiveCount ?? '—'} Live (5m est.)`}
            </span>
            {liveUpdatedAt && !liveError && (
              <span style={{ opacity: 0.75, fontWeight: 500 }}>
                · {new Date(liveUpdatedAt).toLocaleTimeString()}
              </span>
            )}
          </div>
          <button
            type="button"
            className={styles.refreshBtn}
            onClick={() => {
              loadDashboard();
              loadVisitors();
              loadActivity();
            }}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? styles.spin : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      <section className={styles.filterBar} aria-label="Date range filter">
        <div className={styles.presetGroup}>
          {DATE_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`${styles.presetBtn} ${preset === p.id ? styles.presetBtnActive : ''}`}
              onClick={() => {
                setPreset(p.id);
                setActivityPage(1);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>

        {preset === 'custom' && (
          <div className={styles.customDates}>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className={styles.dateInput}
              aria-label="Start date"
            />
            <span className={styles.dateSep}>to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className={styles.dateInput}
              aria-label="End date"
            />
          </div>
        )}
      </section>

      {error && (
        <div className={styles.errorBanner} role="alert" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <span>{error}</span>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => {
              loadDashboard();
              loadVisitors();
              loadActivity();
            }}
          >
            Retry
          </button>
        </div>
      )}

      <section className={styles.kpiGrid} aria-label="Key performance indicators">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const unavailable = Boolean(error && !overview);
          const rawVal = card.data?.value ?? 0;
          const displayVal = loading
            ? '…'
            : unavailable
              ? '—'
              : card.format
                ? card.format(rawVal)
                : rawVal.toLocaleString();
          const ch = formatChange(unavailable ? null : card.data?.changePct);
          return (
            <div key={card.key} className={styles.kpiCard}>
              <div className={styles.kpiTop}>
                <span className={styles.kpiLabel}>{card.label}</span>
                <Icon size={16} className={styles.kpiIcon} />
              </div>
              <div className={styles.kpiValue}>{displayVal}</div>
              <div className={`${styles.kpiDelta} ${styles[`delta_${ch.dir}`]}`}>
                {ch.dir === 'up' && <ArrowUpRight size={13} />}
                {ch.dir === 'down' && <ArrowDownRight size={13} />}
                <span>{ch.text} vs previous period</span>
              </div>
            </div>
          );
        })}
      </section>

      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <h2 className={styles.cardTitle}>Traffic Over Time</h2>
            <p className={styles.cardSub}>
              {overview?.range
                ? `${overview.range.startDate} to ${overview.range.endDate}`
                : 'Select a range'}
            </p>
          </div>
          <div className={styles.chartControls}>
            <div className={styles.toggleGroup}>
              {[
                { id: 'visitors', label: 'Visitors' },
                { id: 'pageViews', label: 'Page Views' },
                { id: 'sessions', label: 'Sessions' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`${styles.toggleBtn} ${chartMetric === m.id ? styles.toggleBtnActive : ''}`}
                  onClick={() => setChartMetric(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div className={styles.toggleGroup}>
              {['daily', 'weekly', 'monthly'].map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`${styles.toggleBtn} ${granularity === g ? styles.toggleBtnActive : ''}`}
                  onClick={() => setGranularity(g)}
                >
                  {g[0].toUpperCase() + g.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>
        <TrafficSvgChart series={traffic} metric={chartMetric} />
      </section>

      <section className={styles.twoColGrid}>
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2 className={styles.cardTitle}>Live Visitors (5-min Window)</h2>
              <p className={styles.cardSub}>
                Estimated active sessions: {live?.loggedInCount ?? 0} registered, {live?.guestCount ?? 0} guest
              </p>
            </div>
          </div>
          {!live?.visitors?.length ? (
            <div className={styles.emptySmall}>No active sessions in the last 5 minutes.</div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Visitor</th>
                    <th>Current Page</th>
                    <th>Location</th>
                    <th>Device</th>
                  </tr>
                </thead>
                <tbody>
                  {live.visitors.slice(0, 12).map((v) => (
                    <tr key={v.sessionId}>
                      <td>
                        <span className={styles.typePill}>
                          {v.visitorType === 'registered' ? v.displayName || 'Registered' : 'Guest'}
                        </span>
                      </td>
                      <td className={styles.mono}>{v.currentPage}</td>
                      <td>
                        {v.city && v.city !== 'Unknown' ? `${v.city}, ${v.country}` : v.country}
                      </td>
                      <td>{v.device} · {v.browser}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2 className={styles.cardTitle}>Top 10 Popular Pages</h2>
              <p className={styles.cardSub}>Sanitized paths (query strings stripped)</p>
            </div>
          </div>
          {!pages.length ? (
            <div className={styles.emptySmall}>No page views recorded in this range.</div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Path</th>
                    <th>Views</th>
                    <th>Avg. Engagement</th>
                  </tr>
                </thead>
                <tbody>
                  {pages.map((p) => (
                    <tr key={p.path}>
                      <td className={styles.mono}>{p.path}</td>
                      <td>{p.views.toLocaleString()}</td>
                      <td>{formatDuration(p.avgEngagementSec)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <section className={styles.threeColGrid}>
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>
              <Globe size={15} /> Geography (Countries & Cities)
            </h2>
          </div>
          <BreakdownBars items={geography.countries} emptyText="No country data yet." />
          {geography.cities?.length > 0 && (
            <div className={styles.subBlock}>
              <div className={styles.subBlockTitle}>Top Cities</div>
              <BreakdownBars items={geography.cities.slice(0, 5)} />
            </div>
          )}
        </div>

        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>
              <Laptop size={15} /> Devices, Browsers & OS
            </h2>
          </div>
          <BreakdownBars items={devices.devices} emptyText="No device data yet." />
          {devices.browsers?.length > 0 && (
            <div className={styles.subBlock}>
              <div className={styles.subBlockTitle}>Browsers</div>
              <BreakdownBars items={devices.browsers.slice(0, 5)} />
            </div>
          )}
          {devices.os?.length > 0 && (
            <div className={styles.subBlock}>
              <div className={styles.subBlockTitle}>Operating Systems</div>
              <BreakdownBars items={devices.os.slice(0, 5)} />
            </div>
          )}
        </div>

        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>
              <Activity size={15} /> Traffic Sources
            </h2>
          </div>
          <BreakdownBars items={devices.sources} emptyText="No referral data yet." />
        </div>
      </section>

      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <h2 className={styles.cardTitle}>Visitor Details</h2>
            <p className={styles.cardSub}>
              Click any row to inspect session history and visited pages.
            </p>
          </div>
          <div className={styles.tableControls}>
            <div className={styles.toggleGroup}>
              {VISITOR_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`${styles.toggleBtn} ${visitorFilter === f.id ? styles.toggleBtnActive : ''}`}
                  onClick={() => {
                    setVisitorFilter(f.id);
                    setVisitorPage(1);
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className={styles.searchWrap}>
              <Search size={14} />
              <input
                type="search"
                value={visitorSearch}
                onChange={(e) => {
                  setVisitorSearch(e.target.value);
                  setVisitorPage(1);
                }}
                placeholder="Search country, page, user..."
                className={styles.searchInput}
              />
            </div>
          </div>
        </div>

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Visitor</th>
                <th>Type</th>
                <th className={styles.sortable} onClick={() => handleSortVisitors('lastVisitAt')}>
                  Last Visit
                </th>
                <th className={styles.sortable} onClick={() => handleSortVisitors('totalSessions')}>
                  Sessions
                </th>
                <th className={styles.sortable} onClick={() => handleSortVisitors('totalPageViews')}>
                  Page Views
                </th>
                <th>Last Page</th>
                <th>Location</th>
                <th>Device</th>
              </tr>
            </thead>
            <tbody>
              {!visitorsData.visitors?.length ? (
                <tr>
                  <td colSpan={8} className={styles.emptyCell}>
                    No visitors match the current filter.
                  </td>
                </tr>
              ) : (
                visitorsData.visitors.map((v) => (
                  <tr
                    key={v.visitorId}
                    className={styles.clickableRow}
                    onClick={() => handleInspectVisitor(v.visitorId)}
                  >
                    <td className={styles.mono}>
                      {v.rawType === 'registered'
                        ? v.displayName || v.email || v.visitorId.slice(0, 10)
                        : v.visitorId.slice(0, 12)}
                    </td>
                    <td>
                      <span className={styles.typePill}>{v.visitorType}</span>
                    </td>
                    <td>{formatDateTime(v.lastVisitAt)}</td>
                    <td>{v.totalSessions}</td>
                    <td>{v.totalPageViews}</td>
                    <td className={styles.mono}>{v.lastVisitedPage}</td>
                    <td>{v.city !== 'Unknown' ? `${v.city}, ${v.country}` : v.country}</td>
                    <td>{v.device} · {v.browser}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className={styles.pagination}>
          <span className={styles.pageInfo}>
            Page {visitorPage} of {totalVisitorPages} ({visitorsData.total || 0} visitors)
          </span>
          <div className={styles.pageBtns}>
            <button
              type="button"
              disabled={visitorPage <= 1}
              onClick={() => setVisitorPage((p) => Math.max(1, p - 1))}
              className={styles.pageBtn}
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              disabled={visitorPage >= totalVisitorPages}
              onClick={() => setVisitorPage((p) => Math.min(totalVisitorPages, p + 1))}
              className={styles.pageBtn}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </section>

      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <h2 className={styles.cardTitle}>User Activity Events</h2>
            <p className={styles.cardSub}>
              Registrations, logins, logouts, project creations, cloud saves, and template opens.
            </p>
          </div>
        </div>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Time</th>
                <th>Event</th>
                <th>Label</th>
                <th>Type</th>
                <th>User</th>
                <th>Path</th>
              </tr>
            </thead>
            <tbody>
              {!activityData.events?.length ? (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    No activity events recorded in this period.
                  </td>
                </tr>
              ) : (
                activityData.events.map((ev) => (
                  <tr key={ev.id}>
                    <td>{formatDateTime(ev.createdAt)}</td>
                    <td>
                      <span className={styles.eventPill}>{ev.eventType}</span>
                    </td>
                    <td>{ev.label || '—'}</td>
                    <td>{ev.visitorType === 'registered' ? 'Registered' : 'Guest'}</td>
                    <td>{ev.email || ev.displayName || (ev.visitorType === 'guest' ? 'Guest' : 'User')}</td>
                    <td className={styles.mono}>{ev.path || '/'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className={styles.pagination}>
          <span className={styles.pageInfo}>
            Page {activityPage} of {totalActivityPages} ({activityData.total || 0} events)
          </span>
          <div className={styles.pageBtns}>
            <button
              type="button"
              disabled={activityPage <= 1}
              onClick={() => setActivityPage((p) => Math.max(1, p - 1))}
              className={styles.pageBtn}
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              disabled={activityPage >= totalActivityPages}
              onClick={() => setActivityPage((p) => Math.min(totalActivityPages, p + 1))}
              className={styles.pageBtn}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </section>

      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <h2 className={styles.cardTitle}>Data Retention & Privacy</h2>
            <p className={styles.cardSub}>
              Configure retention period (30–365 days) and purge expired analytics documents.
              No raw IP addresses are stored.
            </p>
          </div>
          <div className={styles.retentionControls}>
            <select
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value))}
              className={styles.selectInput}
              aria-label="Retention days"
            >
              <option value={30}>30 days</option>
              <option value={90}>90 days</option>
              <option value={180}>180 days</option>
              <option value={365}>365 days</option>
            </select>
            <button type="button" className={styles.secondaryBtn} onClick={handleSaveRetention}>
              Save Policy
            </button>
            <button type="button" className={styles.dangerBtn} onClick={handleCleanup}>
              <Trash2 size={14} />
              <span>Run Cleanup</span>
            </button>
          </div>
        </div>
        {retentionStatus && <div className={styles.statusNote}>{retentionStatus}</div>}
      </section>

      {selectedVisitorDetail && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label="Visitor detail modal"
        >
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <div>
                <h3 className={styles.modalTitle}>Visitor Profile & Session History</h3>
                <p className={styles.modalSub}>{selectedVisitorDetail.visitor?.visitorId}</p>
              </div>
              <button
                type="button"
                className={styles.modalClose}
                onClick={() => setSelectedVisitorDetail(null)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.detailGrid}>
                <div>
                  <span className={styles.detailKey}>Type:</span>{' '}
                  {selectedVisitorDetail.visitor?.visitorType || 'guest'}
                </div>
                <div>
                  <span className={styles.detailKey}>Location:</span>{' '}
                  {selectedVisitorDetail.visitor?.city}, {selectedVisitorDetail.visitor?.country}
                </div>
                <div>
                  <span className={styles.detailKey}>Device:</span>{' '}
                  {selectedVisitorDetail.visitor?.device} · {selectedVisitorDetail.visitor?.browser} ·{' '}
                  {selectedVisitorDetail.visitor?.os}
                </div>
                <div>
                  <span className={styles.detailKey}>First Visit:</span>{' '}
                  {formatDateTime(selectedVisitorDetail.visitor?.firstVisitAt)}
                </div>
              </div>

              <h4 className={styles.modalSectionTitle}>Recent Pages</h4>
              <ul className={styles.recentList}>
                {(selectedVisitorDetail.visitor?.recentPages || []).map((rp, idx) => (
                  <li key={`${rp.path}-${idx}`}>
                    <span className={styles.mono}>{rp.path}</span>
                    <span>{formatDateTime(rp.timestamp)}</span>
                  </li>
                ))}
              </ul>

              <h4 className={styles.modalSectionTitle}>Sessions</h4>
              <ul className={styles.recentList}>
                {(selectedVisitorDetail.sessions || []).map((s) => (
                  <li key={s.sessionId}>
                    <span className={styles.mono}>{s.currentPage || '/'}</span>
                    <span>
                      {formatDuration((s.durationMs || 0) / 1000)} · {formatDateTime(s.startedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminAnalyticsPage;
