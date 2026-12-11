import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Eye, FileJson, ImagePlus, Save, X } from 'lucide-react';

import { useAuth } from '@/auth/AuthContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { apiRequest } from '@/services/apiClient';
import { TEMPLATE_CATEGORIES } from '@/pages/EditImagePage/utils/editableTemplates';
import { ROUTES } from '@/routes/paths';
import {
  MAX_FIRESTORE_TEMPLATE_BYTES,
  estimateTemplateDocumentBytes,
  formatBytesCompact,
  optimizeTemplatePayloadForFirestore,
} from '@/utils/templatePayloadOptimizer';

import styles from './AdminConsole.module.css';

const MAX_THUMB_BYTES = 280 * 1024;

export function AdminNewTemplatePage() {
  useDocumentTitle('Add New Template • Admin Console');
  const { getIdToken } = useAuth();
  const navigate = useNavigate();

  const [categories, setCategories] = useState(
    TEMPLATE_CATEGORIES.filter((c) => c !== 'All')
  );
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Logo');
  const [tagsText, setTagsText] = useState('');
  const [width, setWidth] = useState(1000);
  const [height, setHeight] = useState(1000);
  const [visibility, setVisibility] = useState('public');

  const [thumbnailDataUrl, setThumbnailDataUrl] = useState('');
  const [thumbFileName, setThumbFileName] = useState('');
  const [projectData, setProjectData] = useState(null);
  const [projectFileName, setProjectFileName] = useState('');
  const [optimizationNote, setOptimizationNote] = useState('');

  const [error, setError] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    getIdToken()
      .then((token) =>
        token
          ? apiRequest('/api/admin/categories', {
              method: 'GET',
              headers: { Authorization: `Bearer ${token}` },
            })
          : null
      )
      .then((json) => {
        if (active && Array.isArray(json?.categories) && json.categories.length > 0) {
          const activeNames = json.categories.filter((c) => c.active !== false).map((c) => c.name);
          if (activeNames.length > 0) {
            setCategories(activeNames);
            setCategory((prev) => (activeNames.includes(prev) ? prev : activeNames[0]));
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [getIdToken]);

  const handleThumbnailChange = (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const isJpg =
      file.type === 'image/jpeg' || /\.(jpe?g)$/i.test(file.name || '');
    if (!isJpg) {
      setError('Thumbnail must be a JPG/JPEG image.');
      return;
    }
    if (file.size > MAX_THUMB_BYTES) {
      setError('JPG thumbnail must be 280 KB or smaller for Firestore storage.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      if (!result.startsWith('data:image/jpeg;base64,')) {
        setError('Invalid JPEG file content.');
        return;
      }
      setThumbnailDataUrl(result);
      setThumbFileName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const handleProjectFileChange = async (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/\.(json|pstudio)$/i.test(file.name || '')) {
      setError('Native project file must be a .json or .pstudio file exported from Photoshop Studio.');
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (parsed?.format !== 'pstudio-json' || !Array.isArray(parsed?.layers) || parsed.layers.length === 0) {
        setError(
          'Malformed or unsupported project file. Expected native Photoshop Studio format ("pstudio-json") with at least 1 editable layer.'
        );
        return;
      }
      const opt = await optimizeTemplatePayloadForFirestore({
        projectData: parsed,
        thumbnailDataUrl,
        meta: {
          name: name.trim() || parsed.name || 'Template',
          description: description.trim(),
          category,
          width: parsed.width || width,
          height: parsed.height || height,
          visibility,
        },
      });
      setProjectData(opt.projectData);
      if (opt.thumbnailDataUrl && opt.thumbnailDataUrl !== thumbnailDataUrl) {
        setThumbnailDataUrl(opt.thumbnailDataUrl);
      }
      setProjectFileName(file.name);
      if (parsed.width) setWidth(Math.round(Number(parsed.width)));
      if (parsed.height) setHeight(Math.round(Number(parsed.height)));
      if (!name && parsed.name) setName(String(parsed.name).slice(0, 100));
      if (opt.optimized) {
        setOptimizationNote(
          `Optimized embedded images: ${formatBytesCompact(opt.originalBytes)} → ${formatBytesCompact(opt.finalBytes)}`
        );
      } else {
        setOptimizationNote('');
      }
      if (!opt.fitsFirestore) {
        setError(
          `Template payload is ${formatBytesCompact(opt.finalBytes)} after image optimization, which exceeds the ${formatBytesCompact(MAX_FIRESTORE_TEMPLATE_BYTES)} Firestore document limit. Please reduce embedded image sizes or remove extra raster layers.`
        );
      }
    } catch {
      setError('Could not parse project JSON file. Upload a valid native Photoshop Studio project.');
    }
  };

  const estimatedBytes = useMemo(() => {
    if (!projectData) return 0;
    return estimateTemplateDocumentBytes({
      name: name.trim() || 'Template',
      description: description.trim(),
      category,
      tags: tagsText.split(',').map((t) => t.trim()).filter(Boolean),
      width: Number(width),
      height: Number(height),
      visibility,
      status: 'published',
      thumbnailDataUrl,
      projectData,
    });
  }, [name, description, category, tagsText, width, height, visibility, thumbnailDataUrl, projectData]);

  const validateForm = useCallback(() => {
    if (!name.trim()) {
      setError('Template name is required.');
      return false;
    }
    if (!thumbnailDataUrl) {
      setError('Please upload a JPG thumbnail.');
      return false;
    }
    if (!projectData) {
      setError('Please upload a native editable Photoshop Studio project file (.json / .pstudio).');
      return false;
    }
    if (estimatedBytes > MAX_FIRESTORE_TEMPLATE_BYTES) {
      setError(
        `Template payload is ${formatBytesCompact(estimatedBytes)}, which exceeds the ${formatBytesCompact(MAX_FIRESTORE_TEMPLATE_BYTES)} Firestore document limit. Reduce embedded image sizes before uploading.`
      );
      return false;
    }
    return true;
  }, [name, thumbnailDataUrl, projectData, estimatedBytes]);

  const handleOpenPreview = (e) => {
    e.preventDefault();
    setError('');
    if (validateForm()) {
      setShowPreview(true);
    }
  };

  const handleSubmit = async (targetStatus) => {
    if (!validateForm()) return;
    setSubmitting(true);
    setError('');
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Authentication required.');
      const tags = tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      await apiRequest('/api/admin/templates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          category,
          tags,
          width: Number(width),
          height: Number(height),
          visibility,
          status: targetStatus,
          thumbnailDataUrl,
          projectData,
        }),
        timeoutMs: 30_000,
        retryOnUnavailable: false,
      });
      navigate(ROUTES.adminTemplates);
    } catch (err) {
      setError(err?.message || 'Failed to save template.');
      setShowPreview(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.page} data-testid="admin-new-template-page">
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Add New Template</h1>
          <p className={styles.subtitle}>
            Upload a JPG thumbnail and a native editable Photoshop Studio project (.pstudio / .json).
          </p>
        </div>
        <Link to={ROUTES.adminTemplates} className={styles.secondaryBtn}>
          <ArrowLeft size={14} />
          <span>Back to Templates</span>
        </Link>
      </header>

      {error && (
        <div className={styles.errorBanner} role="alert">
          {error}
        </div>
      )}

      <form className={styles.card} onSubmit={handleOpenPreview}>
        <div className={styles.formGrid}>
          <div className={styles.field}>
            <label className={styles.fieldLabel}>Template Name *</label>
            <input
              className={styles.input}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Modern Agency Pitch Deck"
              required
            />
          </div>

          <div className={styles.field}>
            <label className={styles.fieldLabel}>Category *</label>
            <select
              className={styles.select}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label className={styles.fieldLabel}>Canvas Width (px)</label>
            <input
              type="number"
              min={16}
              max={10000}
              className={styles.input}
              value={width}
              onChange={(e) => setWidth(Number(e.target.value))}
              required
            />
          </div>

          <div className={styles.field}>
            <label className={styles.fieldLabel}>Canvas Height (px)</label>
            <input
              type="number"
              min={16}
              max={10000}
              className={styles.input}
              value={height}
              onChange={(e) => setHeight(Number(e.target.value))}
              required
            />
          </div>

          <div className={styles.field}>
            <label className={styles.fieldLabel}>Tags (comma-separated)</label>
            <input
              className={styles.input}
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="marketing, corporate, dark"
            />
          </div>

          <div className={styles.field}>
            <label className={styles.fieldLabel}>Visibility when Published</label>
            <select
              className={styles.select}
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
            >
              <option value="public">Public (All Users)</option>
              <option value="premium">Premium Users Only</option>
            </select>
          </div>
        </div>

        <div className={styles.field}>
          <label className={styles.fieldLabel}>Description</label>
          <textarea
            className={styles.textarea}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe this editable template..."
          />
        </div>

        <div className={styles.formGrid}>
          <div className={styles.dropBox}>
            <label className={styles.fieldLabel}>
              <ImagePlus size={14} /> JPG Thumbnail * (max 280 KB)
            </label>
            <input type="file" accept="image/jpeg,.jpg,.jpeg" onChange={handleThumbnailChange} />
            <span className={styles.fieldHint}>
              {thumbFileName ? `Selected: ${thumbFileName}` : 'Upload a JPG preview image.'}
            </span>
          </div>

          <div className={styles.dropBox}>
            <label className={styles.fieldLabel}>
              <FileJson size={14} /> Native Project File * (.json / .pstudio)
            </label>
            <input type="file" accept=".json,.pstudio,application/json" onChange={handleProjectFileChange} />
            <span className={styles.fieldHint}>
              {projectData
                ? `Loaded: ${projectFileName} (${projectData.layers.length} editable layers)`
                : 'Must be an editable pstudio-json project (not flattened JPG/PNG).'}
            </span>
            {projectData && (
              <span
                className={styles.fieldHint}
                data-testid="template-payload-size-info"
                style={{
                  color: estimatedBytes > MAX_FIRESTORE_TEMPLATE_BYTES ? '#fca5a5' : '#a7f3d0',
                }}
              >
                Firestore size: {formatBytesCompact(estimatedBytes)} /{' '}
                {formatBytesCompact(MAX_FIRESTORE_TEMPLATE_BYTES)}
                {optimizationNote ? ` (${optimizationNote})` : ''}
              </span>
            )}
          </div>
        </div>

        <div className={styles.headerActions}>
          <button type="submit" className={styles.primaryBtn} disabled={submitting}>
            <Eye size={15} />
            <span>Preview & Review</span>
          </button>
          <button
            type="button"
            className={styles.secondaryBtn}
            disabled={submitting}
            onClick={() => handleSubmit('draft')}
          >
            <Save size={15} />
            <span>Save as Draft</span>
          </button>
        </div>
      </form>

      {showPreview && (
        <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label="Preview template before publishing">
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Preview Before Publishing</h3>
              <button type="button" className={styles.iconBtn} onClick={() => setShowPreview(false)}>
                <X size={15} />
              </button>
            </div>
            <div className={styles.tplThumbWrap}>
              {thumbnailDataUrl && <img src={thumbnailDataUrl} alt={name} />}
            </div>
            <div>
              <div className={styles.tplTitle}>{name}</div>
              <div className={styles.tplMeta}>
                Category: <strong>{category}</strong> · Dimensions:{' '}
                <strong>
                  {width} × {height} px
                </strong>{' '}
                · Editable layers: <strong>{projectData?.layers?.length || 0}</strong>
              </div>
              {description && <p className={styles.subtitle}>{description}</p>}
            </div>
            <div className={styles.headerActions}>
              <button
                type="button"
                className={styles.primaryBtn}
                disabled={submitting}
                onClick={() => handleSubmit('published')}
              >
                <CheckCircle2 size={15} />
                <span>{submitting ? 'Publishing...' : 'Confirm & Publish'}</span>
              </button>
              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={submitting}
                onClick={() => handleSubmit('draft')}
              >
                <Save size={15} />
                <span>Save as Draft</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminNewTemplatePage;
