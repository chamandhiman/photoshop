import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Grid,
  Layers,
  List,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';

import { useAuth } from '@/auth/AuthContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { apiRequest } from '@/services/apiClient';
import TemplatePreviewThumb from '@/pages/EditImagePage/components/WelcomeScreen/TemplatePreviewThumb';
import {
  EDITABLE_TEMPLATES,
  TEMPLATE_CATEGORIES,
} from '@/pages/EditImagePage/utils/editableTemplates';
import { ROUTES } from '@/routes/paths';

import styles from './AdminConsole.module.css';

const PAGE_SIZE = 12;

function formatDate(ms) {
  if (!ms) return 'Built-in';
  try {
    return new Date(ms).toLocaleDateString();
  } catch {
    return '—';
  }
}

export function AdminTemplatesPage() {
  useDocumentTitle('Templates • Admin Console');
  const { getIdToken } = useAuth();

  const [customTemplates, setCustomTemplates] = useState([]);
  const [deletedBuiltinIds, setDeletedBuiltinIds] = useState([]);
  const [categories, setCategories] = useState(
    TEMPLATE_CATEGORIES.filter((c) => c !== 'All')
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState('grid');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);

  const [previewTarget, setPreviewTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', description: '', category: 'More' });
  const [busyId, setBusyId] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');

  const authedFetch = useCallback(
    async (url, opts = {}) => {
      const token = await getIdToken();
      if (!token) throw new Error('Authentication required.');
      return apiRequest(url, {
        ...opts,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          ...(opts.headers || {}),
        },
      });
    },
    [getIdToken]
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [tplRes, catRes] = await Promise.all([
        authedFetch('/api/admin/templates'),
        authedFetch('/api/admin/categories').catch(() => ({ categories: [] })),
      ]);
      setCustomTemplates(tplRes.templates || []);
      setDeletedBuiltinIds(Array.isArray(tplRes.deletedBuiltinIds) ? tplRes.deletedBuiltinIds : []);
      if (Array.isArray(catRes.categories) && catRes.categories.length > 0) {
        setCategories(catRes.categories.map((c) => c.name));
      }
    } catch (err) {
      setError(err?.message || 'Failed to load templates.');
    } finally {
      setLoading(false);
    }
  }, [authedFetch]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!deleteTarget) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !busyId) {
        setDeleteTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteTarget, busyId]);

  const combinedTemplates = useMemo(() => {
    const deletedSet = new Set(deletedBuiltinIds);
    const builtInMapped = EDITABLE_TEMPLATES.filter((t) => !deletedSet.has(t.id)).map((t, idx) => ({
      ...t,
      status: 'published',
      source: 'builtin',
      createdAtMs: 0,
      builtInOrder: idx,
      layersCount: Array.isArray(t.layers) ? t.layers.length : 0,
    }));
    return [...customTemplates, ...builtInMapped];
  }, [customTemplates, deletedBuiltinIds]);

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = combinedTemplates.filter((t) => {
      if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (q) {
        const hay = `${t.name || ''} ${t.category || ''} ${t.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'name') {
        return (a.name || '').localeCompare(b.name || '');
      }
      if (sortBy === 'oldest') {
        return (a.createdAtMs || 0) - (b.createdAtMs || 0);
      }
      // newest
      return (b.createdAtMs || 0) - (a.createdAtMs || 0);
    });
    return list;
  }, [combinedTemplates, search, categoryFilter, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredTemplates.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedTemplates = filteredTemplates.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleTogglePublish = async (tpl) => {
    if (tpl.source !== 'firestore') return;
    const nextStatus = tpl.status === 'published' ? 'draft' : 'published';
    setBusyId(tpl.id);
    setError('');
    try {
      await authedFetch(`/api/admin/templates/${tpl.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setCustomTemplates((prev) =>
        prev.map((item) => (item.id === tpl.id ? { ...item, status: nextStatus } : item))
      );
    } catch (err) {
      setError(err?.message || 'Failed to update status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRequestDelete = (tpl) => {
    if (!tpl || busyId) return;
    setError('');
    setSuccessMsg('');
    setDeleteTarget(tpl);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || busyId) return;
    const target = deleteTarget;
    setBusyId(target.id);
    setError('');
    setSuccessMsg('');
    try {
      await authedFetch(`/api/admin/templates/${encodeURIComponent(target.id)}`, {
        method: 'DELETE',
        body: JSON.stringify({
          source: target.source,
          name: target.name,
          category: target.category,
        }),
      });
      setDeleteTarget(null);
      setSuccessMsg(`Template "${target.name}" has been removed from the template library.`);
      await loadAll();
    } catch (err) {
      setError(err?.message || 'Failed to delete template.');
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenEdit = (tpl) => {
    setEditTarget(tpl);
    setEditForm({
      name: tpl.name || '',
      description: tpl.description || '',
      category: tpl.category || 'More',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setBusyId(editTarget.id);
    setError('');
    try {
      await authedFetch(`/api/admin/templates/${editTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify(editForm),
      });
      setCustomTemplates((prev) =>
        prev.map((item) => (item.id === editTarget.id ? { ...item, ...editForm } : item))
      );
      setEditTarget(null);
    } catch (err) {
      setError(err?.message || 'Failed to save changes.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className={styles.page} data-testid="admin-templates-page">
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Templates</h1>
          <p className={styles.subtitle}>
            Manage uploaded native templates and inspect the {EDITABLE_TEMPLATES.length} built-in
            Studio templates.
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
          <button type="button" className={styles.secondaryBtn} onClick={loadAll}>
            Retry
          </button>
        </div>
      )}

      {successMsg && (
        <div
          className={styles.successBanner}
          role="status"
          data-testid="admin-template-success-banner"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}
        >
          <span>{successMsg}</span>
          <button type="button" className={styles.iconBtn} onClick={() => setSuccessMsg('')} aria-label="Dismiss notification">
            <X size={14} />
          </button>
        </div>
      )}

      <section className={styles.card}>
        <div className={styles.toolbar}>
          <div className={styles.toolbarGroup}>
            <input
              type="search"
              className={styles.input}
              placeholder="Search templates..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <button
              type="button"
              className={styles.mobileFilterToggle}
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              aria-expanded={mobileFiltersOpen}
              data-testid="admin-templates-filter-toggle"
            >
              <SlidersHorizontal size={14} />
              <span>{mobileFiltersOpen ? 'Hide Filters' : 'Filters & Sort'}</span>
            </button>
          </div>

          <div
            className={`${styles.toolbarGroup} ${!mobileFiltersOpen ? styles.filtersCollapsedMobile : ''}`}
            data-testid="admin-templates-filter-group"
          >
            <select
              className={styles.select}
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by category"
            >
              <option value="All">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              className={styles.select}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
            >
              <option value="all">All Status</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
            <select
              className={styles.select}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort templates"
            >
              <option value="newest">Sort: Newest</option>
              <option value="oldest">Sort: Oldest</option>
              <option value="name">Sort: Name</option>
            </select>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
              aria-label="Grid view"
            >
              <Grid size={14} />
            </button>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              aria-label="List view"
            >
              <List size={14} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className={styles.emptyCell}>Loading templates...</div>
        ) : pagedTemplates.length === 0 ? (
          <div className={styles.emptyCell}>No templates match the current filters.</div>
        ) : viewMode === 'grid' ? (
          <div className={styles.tplGrid}>
            {pagedTemplates.map((t) => (
              <div key={`${t.source}-${t.id}`} className={styles.tplCard}>
                <div className={styles.tplThumbWrap}>
                  {t.source === 'builtin' ? (
                    <TemplatePreviewThumb template={t} />
                  ) : t.thumbnailUrl ? (
                    <img src={t.thumbnailUrl} alt={t.name} />
                  ) : (
                    <Layers size={24} color="#64748b" />
                  )}
                </div>
                <div className={styles.tplBody}>
                  <div className={styles.tplTitle}>{t.name}</div>
                  <div className={styles.tplMeta}>
                    {t.category} · {t.width} × {t.height} px
                  </div>
                  <div className={styles.tplMeta}>
                    {formatDate(t.createdAtMs)} · {t.layersCount} layers
                  </div>
                  <div>
                    <span className={t.status === 'published' ? styles.pillPublished : styles.pillDraft}>
                      {t.status === 'published' ? 'Published' : 'Draft'}
                    </span>{' '}
                    {t.source === 'builtin' && <span className={styles.pillMuted}>Built-in</span>}
                  </div>
                  <div className={styles.tplActions}>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      onClick={() => setPreviewTarget(t)}
                    >
                      <Eye size={13} />
                      <span>Preview</span>
                    </button>
                    {t.source === 'firestore' && (
                      <>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          onClick={() => handleOpenEdit(t)}
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          disabled={busyId === t.id}
                          onClick={() => handleTogglePublish(t)}
                        >
                          <CheckCircle2 size={13} />
                          <span>{t.status === 'published' ? 'Unpublish' : 'Publish'}</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className={styles.iconBtn}
                      disabled={Boolean(busyId)}
                      onClick={() => handleRequestDelete(t)}
                      aria-label={`Delete ${t.name}`}
                      data-testid={`delete-template-btn-${t.id}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Template</th>
                  <th>Category</th>
                  <th>Dimensions</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedTemplates.map((t) => (
                  <tr key={`${t.source}-${t.id}`}>
                    <td>{t.name}</td>
                    <td>{t.category}</td>
                    <td>
                      {t.width} × {t.height} px
                    </td>
                    <td>
                      <span className={t.status === 'published' ? styles.pillPublished : styles.pillDraft}>
                        {t.status === 'published' ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td>{formatDate(t.createdAtMs)}</td>
                    <td>
                      <div className={styles.toolbarGroup}>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          onClick={() => setPreviewTarget(t)}
                        >
                          Preview
                        </button>
                        {t.source === 'firestore' && (
                          <>
                            <button
                              type="button"
                              className={styles.iconBtn}
                              onClick={() => handleOpenEdit(t)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className={styles.iconBtn}
                              onClick={() => handleTogglePublish(t)}
                            >
                              {t.status === 'published' ? 'Unpublish' : 'Publish'}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          className={styles.iconBtn}
                          disabled={Boolean(busyId)}
                          onClick={() => handleRequestDelete(t)}
                          data-testid={`delete-template-row-btn-${t.id}`}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className={styles.pagination}>
          <span>
            Showing {(safePage - 1) * PAGE_SIZE + (pagedTemplates.length ? 1 : 0)}–
            {(safePage - 1) * PAGE_SIZE + pagedTemplates.length} of {filteredTemplates.length} templates
          </span>
          <div className={styles.toolbarGroup}>
            <button
              type="button"
              className={styles.iconBtn}
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={14} />
            </button>
            <span>
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              className={styles.iconBtn}
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {previewTarget && (
        <div className={styles.modalBackdrop} role="dialog" aria-modal="true">
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>{previewTarget.name}</h3>
              <button type="button" className={styles.iconBtn} onClick={() => setPreviewTarget(null)}>
                <X size={15} />
              </button>
            </div>
            <div className={styles.tplThumbWrap}>
              {previewTarget.source === 'builtin' ? (
                <TemplatePreviewThumb template={previewTarget} />
              ) : previewTarget.thumbnailUrl ? (
                <img src={previewTarget.thumbnailUrl} alt={previewTarget.name} />
              ) : null}
            </div>
            <div className={styles.tplMeta}>
              Category: <strong>{previewTarget.category}</strong> · Canvas:{' '}
              <strong>
                {previewTarget.width} × {previewTarget.height} px
              </strong>{' '}
              · Layers: <strong>{previewTarget.layersCount}</strong>
            </div>
            {previewTarget.description && <p className={styles.subtitle}>{previewTarget.description}</p>}
          </div>
        </div>
      )}

      {editTarget && (
        <div className={styles.modalBackdrop} role="dialog" aria-modal="true">
          <form className={styles.modal} onSubmit={handleSaveEdit}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Edit Template</h3>
              <button type="button" className={styles.iconBtn} onClick={() => setEditTarget(null)}>
                <X size={15} />
              </button>
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Template Name</label>
              <input
                className={styles.input}
                required
                value={editForm.name}
                onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Category</label>
              <select
                className={styles.select}
                value={editForm.category}
                onChange={(e) => setEditForm((f) => ({ ...f, category: e.target.value }))}
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Description</label>
              <textarea
                className={styles.textarea}
                value={editForm.description}
                onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            <div className={styles.headerActions}>
              <button type="submit" className={styles.primaryBtn} disabled={busyId === editTarget.id}>
                Save Changes
              </button>
              <button type="button" className={styles.secondaryBtn} onClick={() => setEditTarget(null)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-template-modal-title"
          data-testid="delete-template-modal"
          onClick={() => {
            if (!busyId) setDeleteTarget(null);
          }}
        >
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 id="delete-template-modal-title" className={styles.modalTitle}>
                Delete Template
              </h3>
              <button
                type="button"
                className={styles.iconBtn}
                disabled={Boolean(busyId)}
                onClick={() => setDeleteTarget(null)}
                aria-label="Close delete confirmation"
              >
                <X size={15} />
              </button>
            </div>
            <p className={styles.subtitle}>
              Are you sure you want to delete{' '}
              <strong>{deleteTarget.name}</strong> (
              <span data-testid="delete-template-source-badge">
                {deleteTarget.source === 'builtin' ? 'Built-in' : 'Custom'}
              </span>
              )? Deletion removes this template from the Admin and User template library.
            </p>
            <div className={styles.headerActions}>
              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={Boolean(busyId)}
                onClick={() => setDeleteTarget(null)}
                data-testid="delete-template-cancel-btn"
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.dangerBtn}
                disabled={busyId === deleteTarget.id}
                onClick={handleConfirmDelete}
                data-testid="delete-template-confirm-btn"
              >
                <Trash2 size={14} />
                <span>{busyId === deleteTarget.id ? 'Deleting...' : 'Delete Template'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminTemplatesPage;
