import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Copy,
  CreditCard,
  ExternalLink,
  FolderKanban,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';

import { useAuth } from '@/auth/AuthContext';
import CloudStatusBadge from '@/components/common/CloudStatusBadge';
import TemplatePreviewThumb from '@/pages/EditImagePage/components/WelcomeScreen/TemplatePreviewThumb';
import {
  EDITABLE_TEMPLATES,
  TEMPLATE_CATEGORIES,
} from '@/pages/EditImagePage/utils/editableTemplates';
import { ROUTES } from '@/routes/paths';
import { getCloudConnectionState, subscribeCloudConnection } from '@/services/apiClient';
import {
  deleteUserProject,
  duplicateUserProject,
  listActiveCategories,
  listDeletedBuiltinTemplateIds,
  listPublishedTemplates,
  mergeTemplatesCatalog,
  listUserProjects,
  renameUserProject,
  resolveProjectThumbnailUrl,
} from '@/services/dashboardService';

import styles from './UserDashboardPage.module.css';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'projects', label: 'My Projects', icon: FolderKanban },
  { id: 'templates', label: 'My Templates', icon: LayoutTemplate },
  { id: 'account', label: 'My Account', icon: User },
  { id: 'subscription', label: 'Subscription', icon: CreditCard },
];

function ProjectThumbnail({ project, size = 30 }) {
  const [src, setSrc] = useState(project?.thumbnailUrl || '');

  useEffect(() => {
    let active = true;
    if (project?.thumbnailUrl) {
      setSrc(project.thumbnailUrl);
      return () => {
        active = false;
      };
    }
    if (!project?.thumbnailPath) {
      setSrc('');
      return () => {
        active = false;
      };
    }
    resolveProjectThumbnailUrl(project).then((url) => {
      if (active && url) setSrc(url);
    });
    return () => {
      active = false;
    };
  }, [project]);

  if (src) {
    return <img src={src} alt={project?.name || 'Project thumbnail'} />;
  }
  return <FolderKanban size={size} color="#64748b" />;
}

export function UserDashboardPage() {
  const { user, profile, role, subscriptionStatus, isAdmin, isPremium, logout } = useAuth();
  const navigate = useNavigate();

  const [activeSection, setActiveSection] = useState('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Projects state (Firestore user-owned)
  const [projects, setProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectsError, setProjectsError] = useState('');
  const [cloudState, setCloudState] = useState(() => getCloudConnectionState());
  const [projectActionBusyId, setProjectActionBusyId] = useState(null);
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameDraft, setRenameDraft] = useState('');

  // Templates state (Firestore admin-published + Studio library)
  const [publishedTemplates, setPublishedTemplates] = useState([]);
  const [deletedBuiltinIds, setDeletedBuiltinIds] = useState(() => new Set());
  const [activeCategories, setActiveCategories] = useState([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [templatesError, setTemplatesError] = useState('');
  const [templateCat, setTemplateCat] = useState('All');
  const [templateQuery, setTemplateQuery] = useState('');

  const uid = user?.uid || profile?.uid || '';
  const displayName = (profile?.displayName || user?.displayName || '').trim();
  const displayEmail = (profile?.email || user?.email || '').trim();
  const photoURL = profile?.photoURL || user?.photoURL || '';
  const greetingName = displayName || displayEmail?.split('@')[0] || 'Creator';
  const avatarInitial = greetingName.slice(0, 1).toUpperCase();

  const loadDashboardData = useCallback(async () => {
    if (!uid) return;
    setProjectsLoading(true);
    setProjectsError('');
    setTemplatesLoading(true);
    setTemplatesError('');

    const [projRes, tplRes, catRes, delRes] = await Promise.allSettled([
      listUserProjects(uid),
      listPublishedTemplates(isPremium || isAdmin),
      listActiveCategories(),
      listDeletedBuiltinTemplateIds(),
    ]);

    if (projRes.status === 'fulfilled') {
      setProjects(projRes.value);
    } else {
      setProjectsError(projRes.reason?.message || 'Could not load your saved projects.');
    }
    setProjectsLoading(false);

    if (tplRes.status === 'fulfilled') {
      setPublishedTemplates(tplRes.value);
    } else {
      setTemplatesError(
        tplRes.reason?.message || 'Could not load admin-published templates from Firestore.'
      );
    }
    if (catRes.status === 'fulfilled' && Array.isArray(catRes.value)) {
      setActiveCategories(catRes.value);
    }
    if (delRes.status === 'fulfilled' && delRes.value instanceof Set) {
      setDeletedBuiltinIds(delRes.value);
    }
    setTemplatesLoading(false);
  }, [uid, isPremium, isAdmin]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  useEffect(() => {
    return subscribeCloudConnection(setCloudState);
  }, []);

  const allTemplates = useMemo(
    () => mergeTemplatesCatalog(publishedTemplates, deletedBuiltinIds, EDITABLE_TEMPLATES),
    [publishedTemplates, deletedBuiltinIds]
  );

  const filteredTemplates = useMemo(() => {
    const q = templateQuery.trim().toLowerCase();
    return allTemplates.filter((t) => {
      if (templateCat !== 'All' && t.category !== templateCat) return false;
      if (q) {
        const hay = `${t.name || ''} ${t.category || ''} ${t.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allTemplates, templateCat, templateQuery]);

  const categoryOptions = useMemo(() => {
    if (!activeCategories.length) return TEMPLATE_CATEGORIES;
    const names = activeCategories.map((c) => c.name).filter(Boolean);
    return ['All', ...Array.from(new Set(names))];
  }, [activeCategories]);

  const handleCreateNewDesign = () => {
    navigate(ROUTES.home, { state: { createNewDesign: true } });
  };

  const handleOpenTemplate = (template) => {
    const independentCopy = JSON.parse(JSON.stringify(template));
    navigate(ROUTES.home, { state: { openTemplate: independentCopy } });
  };

  const handleOpenProject = (project) => {
    if (project?.storagePath) {
      navigate(ROUTES.home, { state: { openCloudProjectId: project.id } });
    } else if (project?.documentData) {
      navigate(ROUTES.home, { state: { openTemplate: project.documentData } });
    } else {
      navigate(ROUTES.home);
    }
  };

  const handleConfirmRename = async (e) => {
    e.preventDefault();
    if (!renameTarget || !uid) return;
    setProjectActionBusyId(renameTarget.id);
    setProjectsError('');
    try {
      const updatedName = await renameUserProject(renameTarget.id, uid, renameDraft);
      setProjects((prev) =>
        prev.map((p) => (p.id === renameTarget.id ? { ...p, name: updatedName } : p))
      );
      setRenameTarget(null);
      setRenameDraft('');
    } catch (err) {
      setProjectsError(err?.message || 'Failed to rename project.');
    } finally {
      setProjectActionBusyId(null);
    }
  };

  const handleDuplicateProject = async (project) => {
    if (!uid) return;
    setProjectActionBusyId(project.id);
    setProjectsError('');
    try {
      const duplicated = await duplicateUserProject(project, uid);
      setProjects((prev) => [duplicated, ...prev]);
    } catch (err) {
      setProjectsError(err?.message || 'Failed to duplicate project.');
    } finally {
      setProjectActionBusyId(null);
    }
  };

  const handleDeleteProject = async (project) => {
    if (!uid) return;
    setProjectActionBusyId(project.id);
    setProjectsError('');
    try {
      await deleteUserProject(project.id, uid);
      setProjects((prev) => prev.filter((p) => p.id !== project.id));
    } catch (err) {
      setProjectsError(err?.message || 'Failed to delete project.');
    } finally {
      setProjectActionBusyId(null);
    }
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
      navigate(ROUTES.login, { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const activeNavTitle =
    NAV_ITEMS.find((item) => item.id === activeSection)?.label || 'Dashboard';

  return (
    <div className={styles.dashboardShell} data-testid="user-dashboard-page">
      {/* Sidebar */}
      <aside className={`${styles.sidebar} ${mobileNavOpen ? styles.sidebarOpen : ''}`}>
        <div className={styles.sidebarTop}>
          <div className={styles.brandRow}>
            <Link to={ROUTES.home} className={styles.brandLink}>
              <span className={styles.brandMark}>Ps</span>
              <span>Photoshop Studio</span>
            </Link>
            {mobileNavOpen && (
              <button
                type="button"
                className={styles.iconActionBtn}
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <nav className={styles.navList} aria-label="Dashboard navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`${styles.navItem} ${
                    activeSection === item.id ? styles.navItemActive : ''
                  }`}
                  onClick={() => {
                    setActiveSection(item.id);
                    setMobileNavOpen(false);
                  }}
                  data-testid={`dashboard-nav-${item.id}`}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className={styles.sidebarFooter}>
          <Link to={ROUTES.home} className={styles.navItem}>
            <ExternalLink size={16} />
            <span>Open Editor</span>
          </Link>
          {isAdmin && (
            <Link to={ROUTES.admin} className={styles.navItem}>
              <ShieldCheck size={16} />
              <span>Admin Access</span>
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className={styles.mainColumn}>
        <header className={styles.topHeader}>
          <div className={styles.headerLeft}>
            <button
              type="button"
              className={styles.mobileMenuBtn}
              onClick={() => setMobileNavOpen((p) => !p)}
              aria-label="Toggle dashboard menu"
            >
              <Menu size={18} />
            </button>
            <h1 className={styles.headerTitle}>{activeNavTitle}</h1>
          </div>

          <div className={styles.headerRight}>
            <CloudStatusBadge />
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={handleCreateNewDesign}
              data-testid="dashboard-create-new-btn"
            >
              <Plus size={15} />
              <span>Create New Design</span>
            </button>

            <div className={styles.accountMenuWrap}>
              <button
                type="button"
                className={styles.accountTrigger}
                onClick={() => setAccountMenuOpen((p) => !p)}
                data-testid="dashboard-account-trigger"
              >
                <span className={styles.avatarCircle}>
                  {photoURL ? <img src={photoURL} alt={greetingName} /> : avatarInitial}
                </span>
                <span>{greetingName}</span>
              </button>

              {accountMenuOpen && (
                <div className={styles.accountDropdown} role="menu">
                  <div className={styles.dropdownMeta}>
                    {displayName && <span className={styles.dropdownName}>{displayName}</span>}
                    <span className={styles.dropdownEmail}>{displayEmail}</span>
                    <span className={styles.rolePill}>{role}</span>
                  </div>
                  <button
                    type="button"
                    className={styles.dropdownBtn}
                    onClick={() => {
                      setActiveSection('account');
                      setAccountMenuOpen(false);
                    }}
                  >
                    <User size={14} />
                    <span>My Account</span>
                  </button>
                  <button
                    type="button"
                    className={styles.dropdownBtn}
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    data-testid="dashboard-logout-btn"
                  >
                    <LogOut size={14} />
                    <span>{isLoggingOut ? 'Logging out...' : 'Logout'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className={styles.contentArea}>
          {/* 1. OVERVIEW */}
          {activeSection === 'overview' && (
            <>
              <section className={styles.heroBanner}>
                <div>
                  <h2 className={styles.heroTitle}>Welcome back, {greetingName}</h2>
                  <p className={styles.heroSubtitle}>
                    Start a blank canvas, customize a studio template, or continue your saved work.
                  </p>
                </div>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={handleCreateNewDesign}
                >
                  <Plus size={15} />
                  <span>Create New Design</span>
                </button>
              </section>

              <section className={styles.statsGrid}>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>Total Projects</span>
                  <span className={styles.statValue}>
                    {projectsLoading ? '—' : projectsError && projects.length === 0 ? '—' : projects.length}
                  </span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>Available Templates</span>
                  <span className={styles.statValue}>{allTemplates.length}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>Subscription</span>
                  <span className={styles.statValue}>{subscriptionStatus}</span>
                </div>
                <div className={styles.statCard}>
                  <span className={styles.statLabel}>Account Role</span>
                  <span className={styles.statValue}>{role}</span>
                </div>
              </section>

              <section>
                <div className={styles.sectionHeader} style={{ marginBottom: '0.85rem' }}>
                  <h3 className={styles.sectionTitle}>Recent Projects</h3>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => setActiveSection('projects')}
                  >
                    View All
                  </button>
                </div>
                {projectsError && (
                  <div className={styles.errorBanner} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                    <span>{projectsError}</span>
                    <button type="button" className={styles.secondaryBtn} onClick={loadDashboardData}>
                      Retry
                    </button>
                  </div>
                )}
                {projectsLoading && projects.length === 0 ? (
                  <div className={styles.emptyState}>
                    <p className={styles.emptyText}>
                      {cloudState.status === 'connecting'
                        ? 'Connecting to cloud services. Your projects will appear shortly.'
                        : 'Loading your projects...'}
                    </p>
                  </div>
                ) : !projectsError && projects.length === 0 ? (
                  <div className={styles.emptyState}>
                    <FolderKanban size={28} color="#8b5cf6" />
                    <h4 className={styles.emptyTitle}>No saved cloud projects yet</h4>
                    <p className={styles.emptyText}>
                      Your personal Firestore workspace is ready and isolated to your account.
                      Create a new design or pick a template below to get started.
                    </p>
                  </div>
                ) : (
                  <div className={styles.cardGrid}>
                    {projects.slice(0, 4).map((proj) => (
                      <div key={proj.id} className={styles.itemCard}>
                        <div className={styles.thumbWrap}>
                          <ProjectThumbnail project={proj} size={30} />
                        </div>
                        <div className={styles.cardBody}>
                          <h4 className={styles.cardTitle}>{proj.name}</h4>
                          <span className={styles.cardMeta}>Modified {proj.updatedAtLabel}</span>
                          <div className={styles.cardActions}>
                            <button
                              type="button"
                              className={styles.primaryBtn}
                              style={{ flex: 1, justifyContent: 'center' }}
                              onClick={() => handleOpenProject(proj)}
                            >
                              Open
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {/* 2. MY PROJECTS */}
          {activeSection === 'projects' && (
            <section>
              <div className={styles.sectionHeader} style={{ marginBottom: '1rem' }}>
                <h2 className={styles.sectionTitle}>My Projects ({projects.length})</h2>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={handleCreateNewDesign}
                >
                  <Plus size={15} />
                  <span>New Project</span>
                </button>
              </div>

              {projectsError && (
                <div className={styles.errorBanner} style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                  <span>{projectsError}</span>
                  <button type="button" className={styles.secondaryBtn} onClick={loadDashboardData}>
                    Retry
                  </button>
                </div>
              )}

              {projectsLoading && projects.length === 0 ? (
                <div className={styles.emptyState}>
                  <p className={styles.emptyText}>
                    {cloudState.status === 'connecting'
                      ? 'Connecting to cloud services. Your projects will appear shortly.'
                      : 'Loading your projects...'}
                  </p>
                </div>
              ) : !projectsError && projects.length === 0 ? (
                <div className={styles.emptyState} data-testid="projects-empty-state">
                  <FolderKanban size={32} color="#8b5cf6" />
                  <h3 className={styles.emptyTitle}>No saved projects found</h3>
                  <p className={styles.emptyText}>
                    Cloud project saving from the editor is pending in a later phase. Any projects
                    stored in your Firestore <code>projects</code> collection will appear here.
                  </p>
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    onClick={handleCreateNewDesign}
                  >
                    <Plus size={15} />
                    <span>Create New Design in Editor</span>
                  </button>
                </div>
              ) : (
                <div className={styles.cardGrid}>
                  {projects.map((proj) => {
                    const isBusy = projectActionBusyId === proj.id;
                    return (
                      <div key={proj.id} className={styles.itemCard}>
                        <div className={styles.thumbWrap}>
                          <ProjectThumbnail project={proj} size={32} />
                        </div>
                        <div className={styles.cardBody}>
                          <h3 className={styles.cardTitle}>{proj.name}</h3>
                          <span className={styles.cardMeta}>Modified {proj.updatedAtLabel}</span>
                          <div className={styles.cardActions}>
                            <button
                              type="button"
                              className={styles.primaryBtn}
                              style={{ flex: 1, justifyContent: 'center' }}
                              onClick={() => handleOpenProject(proj)}
                              disabled={isBusy}
                            >
                              Open
                            </button>
                            <button
                              type="button"
                              className={styles.iconActionBtn}
                              title="Rename project"
                              disabled={isBusy}
                              onClick={() => {
                                setRenameTarget(proj);
                                setRenameDraft(proj.name);
                              }}
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              className={styles.iconActionBtn}
                              title="Duplicate project"
                              disabled={isBusy}
                              onClick={() => handleDuplicateProject(proj)}
                            >
                              <Copy size={14} />
                            </button>
                            <button
                              type="button"
                              className={`${styles.iconActionBtn} ${styles.iconActionDanger}`}
                              title="Delete project"
                              disabled={isBusy}
                              onClick={() => handleDeleteProject(proj)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* 3. MY TEMPLATES */}
          {activeSection === 'templates' && (
            <section>
              <div className={styles.filterBar} style={{ marginBottom: '1rem' }}>
                <div className={styles.pillRow}>
                  {categoryOptions.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`${styles.catPill} ${
                        templateCat === cat ? styles.catPillActive : ''
                      }`}
                      onClick={() => setTemplateCat(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <input
                  type="search"
                  className={styles.searchInput}
                  placeholder="Search templates..."
                  value={templateQuery}
                  onChange={(e) => setTemplateQuery(e.target.value)}
                />
              </div>

              {templatesError && (
                <div className={styles.errorBanner} style={{ marginBottom: '1rem' }}>
                  {templatesError}
                </div>
              )}

              {templatesLoading ? (
                <div className={styles.emptyState}>
                  <p className={styles.emptyText}>Loading templates...</p>
                </div>
              ) : filteredTemplates.length === 0 ? (
                <div className={styles.emptyState}>
                  <LayoutTemplate size={30} color="#8b5cf6" />
                  <h3 className={styles.emptyTitle}>No matching templates</h3>
                  <p className={styles.emptyText}>
                    Try another category or clear your search filter.
                  </p>
                </div>
              ) : (
                <div className={styles.cardGrid}>
                  {filteredTemplates.map((tpl) => (
                    <div key={tpl.id} className={styles.itemCard}>
                      <div className={styles.thumbWrap}>
                        {tpl.thumbnailUrl ? (
                          <img src={tpl.thumbnailUrl} alt={tpl.name} />
                        ) : (
                          <TemplatePreviewThumb template={tpl} />
                        )}
                      </div>
                      <div className={styles.cardBody}>
                        <h3 className={styles.cardTitle}>{tpl.name}</h3>
                        <span className={styles.cardMeta}>
                          {tpl.category} • {tpl.width} × {tpl.height} px
                        </span>
                        <div className={styles.cardActions}>
                          <button
                            type="button"
                            className={styles.primaryBtn}
                            style={{ width: '100%', justifyContent: 'center' }}
                            onClick={() => handleOpenTemplate(tpl)}
                            data-testid={`dashboard-open-template-${tpl.id}`}
                          >
                            Use Template
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 4. MY ACCOUNT */}
          {activeSection === 'account' && (
            <section className={styles.panelCard} data-testid="dashboard-account-section">
              <h2 className={styles.sectionTitle}>My Account</h2>
              <div className={styles.infoGrid}>
                <span className={styles.infoKey}>Display Name</span>
                <span className={styles.infoVal}>{displayName || 'Not set'}</span>
                <span className={styles.infoKey}>Email</span>
                <span className={styles.infoVal}>{displayEmail}</span>
                <span className={styles.infoKey}>User ID (UID)</span>
                <span className={styles.infoVal}>{uid}</span>
                <span className={styles.infoKey}>Account Role</span>
                <span className={styles.infoVal} style={{ textTransform: 'capitalize' }}>
                  {role}
                </span>
                <span className={styles.infoKey}>Subscription Status</span>
                <span className={styles.infoVal} style={{ textTransform: 'capitalize' }}>
                  {subscriptionStatus}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', paddingTop: '0.5rem' }}>
                <Link to={ROUTES.home} className={styles.secondaryBtn}>
                  Return to Editor
                </Link>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                >
                  <LogOut size={14} />
                  <span>{isLoggingOut ? 'Logging out...' : 'Logout'}</span>
                </button>
              </div>
            </section>
          )}

          {/* 5. SUBSCRIPTION */}
          {activeSection === 'subscription' && (
            <section className={styles.panelCard} data-testid="dashboard-subscription-section">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h2 className={styles.sectionTitle}>Subscription Plan</h2>
                <span className={styles.rolePill}>
                  {isPremium || isAdmin ? 'Premium Enabled' : 'Free Plan'}
                </span>
              </div>
              <p className={styles.emptyText} style={{ maxWidth: 'none' }}>
                Current status: <strong style={{ color: '#ffffff' }}>{subscriptionStatus}</strong>
              </p>
              <ul className={styles.featureList}>
                <li>Full Photoshop Studio browser editor, layers, masks, and PSD export</li>
                <li>Access to all free studio templates and custom typography tools</li>
                <li>Personal Firestore account profile and project workspace</li>
                <li>
                  Premium templates &amp; expanded cloud storage{' '}
                  {isPremium || isAdmin ? '(Unlocked)' : '(Available with Premium upgrade)'}
                </li>
              </ul>
              <div>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  disabled
                  title="Billing and payment integration will be added in a future phase"
                >
                  <Sparkles size={15} />
                  <span>Upgrade to Premium (Coming Soon)</span>
                </button>
              </div>
            </section>
          )}
        </main>
      </div>

      {/* Rename Project Modal */}
      {renameTarget && (
        <div className={styles.modalBackdrop} onClick={() => setRenameTarget(null)}>
          <form
            className={styles.modalCard}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmRename}
          >
            <h3 className={styles.sectionTitle}>Rename Project</h3>
            <input
              type="text"
              className={styles.searchInput}
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              autoFocus
              required
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => setRenameTarget(null)}
              >
                Cancel
              </button>
              <button type="submit" className={styles.primaryBtn}>
                Save Name
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default UserDashboardPage;
