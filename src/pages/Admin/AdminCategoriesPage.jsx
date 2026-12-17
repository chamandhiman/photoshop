import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';

import { useAuth } from '@/auth/AuthContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { apiRequest } from '@/services/apiClient';
import { EDITABLE_TEMPLATES } from '@/pages/EditImagePage/utils/editableTemplates';

import styles from './AdminConsole.module.css';

const ICON_OPTIONS = ['Hexagon', 'Image', 'FileText', 'Share2', 'Sparkles', 'Briefcase', 'Layout', 'Layers'];

export function AdminCategoriesPage() {
  useDocumentTitle('Categories • Admin Console');
  const { getIdToken } = useAuth();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [form, setForm] = useState({
    name: '',
    description: '',
    icon: 'Layers',
    displayOrder: 10,
    active: true,
  });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [reassignTo, setReassignTo] = useState('');
  const [busy, setBusy] = useState(false);

  const builtInCounts = useMemo(() => {
    const counts = {};
    for (const t of EDITABLE_TEMPLATES) {
      const cat = t.category || 'More';
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return counts;
  }, []);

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

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await authedFetch('/api/admin/categories');
      setCategories(data.categories || []);
    } catch (err) {
      setError(err?.message || 'Failed to load categories.');
    } finally {
      setLoading(false);
    }
  }, [authedFetch]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const openAdd = () => {
    setEditingCat(null);
    setForm({
      name: '',
      description: '',
      icon: 'Layers',
      displayOrder: categories.length + 1,
      active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (cat) => {
    setEditingCat(cat);
    setForm({
      name: cat.name || '',
      description: cat.description || '',
      icon: cat.icon || 'Layers',
      displayOrder: Number(cat.displayOrder || 1),
      active: cat.active !== false,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (editingCat) {
        await authedFetch(`/api/admin/categories/${editingCat.id}`, {
          method: 'PATCH',
          body: JSON.stringify(form),
        });
      } else {
        await authedFetch('/api/admin/categories', {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      setModalOpen(false);
      await loadCategories();
    } catch (err) {
      setError(err?.message || 'Failed to save category.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setError('');
    try {
      const qs = reassignTo ? `?reassignTo=${encodeURIComponent(reassignTo)}` : '';
      await authedFetch(`/api/admin/categories/${deleteTarget.id}${qs}`, {
        method: 'DELETE',
      });
      setDeleteTarget(null);
      setReassignTo('');
      await loadCategories();
    } catch (err) {
      setError(err?.message || 'Cannot delete category.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.page} data-testid="admin-categories-page">
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Categories</h1>
          <p className={styles.subtitle}>
            Create and organize template categories shown in the Admin Console and User Dashboard.
          </p>
        </div>
        <button type="button" className={styles.primaryBtn} onClick={openAdd}>
          <Plus size={15} />
          <span>Add Category</span>
        </button>
      </header>

      {error && (
        <div className={styles.errorBanner} role="alert" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <span>{error}</span>
          <button type="button" className={styles.secondaryBtn} onClick={loadCategories}>
            Retry
          </button>
        </div>
      )}

      <section className={styles.card}>
        <div className={styles.desktopTableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>#</th>
                <th>Category Name</th>
                <th>Description</th>
                <th>Icon</th>
                <th>Templates</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className={styles.emptyCell}>
                    Loading categories...
                  </td>
                </tr>
              ) : categories.length === 0 ? (
                <tr>
                  <td colSpan={7} className={styles.emptyCell}>
                    No categories found.
                  </td>
                </tr>
              ) : (
                categories.map((cat) => {
                  const totalCount =
                    Number(cat.customTemplateCount || 0) + Number(builtInCounts[cat.name] || 0);
                  return (
                    <tr key={cat.id}>
                      <td>{cat.displayOrder}</td>
                      <td>
                        <strong>{cat.name}</strong>
                      </td>
                      <td>{cat.description || '—'}</td>
                      <td>{cat.icon}</td>
                      <td>{totalCount}</td>
                      <td>
                        <span className={cat.active ? styles.pillPublished : styles.pillMuted}>
                          {cat.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <div className={styles.toolbarGroup}>
                          <button
                            type="button"
                            className={styles.iconBtn}
                            onClick={() => openEdit(cat)}
                            aria-label={`Edit ${cat.name}`}
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            className={styles.iconBtn}
                            onClick={() => {
                              setDeleteTarget(cat);
                              const fallback = categories.find((c) => c.id !== cat.id)?.name || 'More';
                              setReassignTo(cat.customTemplateCount > 0 ? fallback : '');
                            }}
                            aria-label={`Delete ${cat.name}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className={styles.mobileCardList} data-testid="mobile-categories-list">
          {loading ? (
            <div className={styles.emptyCell}>Loading categories...</div>
          ) : categories.length === 0 ? (
            <div className={styles.emptyCell}>No categories found.</div>
          ) : (
            categories.map((cat) => {
              const totalCount =
                Number(cat.customTemplateCount || 0) + Number(builtInCounts[cat.name] || 0);
              return (
                <div key={cat.id} className={styles.mobileCardItem}>
                  <div className={styles.mobileCardTop}>
                    <strong>
                      #{cat.displayOrder} {cat.name}
                    </strong>
                    <span className={cat.active ? styles.pillPublished : styles.pillMuted}>
                      {cat.active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div className={styles.mobileCardMeta}>
                    {cat.description || 'No description'} · {totalCount} templates
                  </div>
                  <div className={styles.mobileCardTop}>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      onClick={() => openEdit(cat)}
                      aria-label={`Edit ${cat.name}`}
                    >
                      <Pencil size={13} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      onClick={() => {
                        setDeleteTarget(cat);
                        const fallback = categories.find((c) => c.id !== cat.id)?.name || 'More';
                        setReassignTo(cat.customTemplateCount > 0 ? fallback : '');
                      }}
                      aria-label={`Delete ${cat.name}`}
                    >
                      <Trash2 size={13} />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {modalOpen && (
        <div className={styles.modalBackdrop} role="dialog" aria-modal="true">
          <form className={styles.modal} onSubmit={handleSave}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {editingCat ? `Edit Category: ${editingCat.name}` : 'Add Category'}
              </h3>
              <button type="button" className={styles.iconBtn} onClick={() => setModalOpen(false)}>
                <X size={15} />
              </button>
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Category Name *</label>
              <input
                className={styles.input}
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Description</label>
              <textarea
                className={styles.textarea}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Icon</label>
                <select
                  className={styles.select}
                  value={form.icon}
                  onChange={(e) => setForm((f) => ({ ...f, icon: e.target.value }))}
                >
                  {ICON_OPTIONS.map((ic) => (
                    <option key={ic} value={ic}>
                      {ic}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.fieldLabel}>Display Order</label>
                <input
                  type="number"
                  className={styles.input}
                  value={form.displayOrder}
                  onChange={(e) => setForm((f) => ({ ...f, displayOrder: Number(e.target.value) }))}
                />
              </div>
            </div>
            <label className={styles.toolbarGroup}>
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
              />
              <span className={styles.fieldLabel}>Active</span>
            </label>
            <div className={styles.headerActions}>
              <button type="submit" className={styles.primaryBtn} disabled={busy}>
                {busy ? 'Saving...' : 'Save Category'}
              </button>
              <button type="button" className={styles.secondaryBtn} onClick={() => setModalOpen(false)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div className={styles.modalBackdrop} role="dialog" aria-modal="true">
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Delete Category: {deleteTarget.name}</h3>
              <button type="button" className={styles.iconBtn} onClick={() => setDeleteTarget(null)}>
                <X size={15} />
              </button>
            </div>
            {deleteTarget.customTemplateCount > 0 ? (
              <div className={styles.field}>
                <p className={styles.subtitle}>
                  {deleteTarget.customTemplateCount} uploaded template(s) currently use this category.
                  Select a destination category to reassign them safely before deleting:
                </p>
                <select
                  className={styles.select}
                  value={reassignTo}
                  onChange={(e) => setReassignTo(e.target.value)}
                >
                  {categories
                    .filter((c) => c.id !== deleteTarget.id)
                    .map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>
            ) : (
              <p className={styles.subtitle}>
                Are you sure you want to delete the category "{deleteTarget.name}"?
              </p>
            )}
            <div className={styles.headerActions}>
              <button
                type="button"
                className={styles.dangerBtn}
                disabled={busy}
                onClick={handleConfirmDelete}
              >
                {busy ? 'Deleting...' : 'Confirm Delete'}
              </button>
              <button type="button" className={styles.secondaryBtn} onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminCategoriesPage;
