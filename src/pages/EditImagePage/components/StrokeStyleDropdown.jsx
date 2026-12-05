import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Plus, Check } from 'lucide-react';

const CUSTOM_STROKE_PRESETS_KEY = 'photoshop_custom_stroke_presets_v1';

const BUILTIN_STROKE_OPTIONS = [
  { id: 'solid', label: 'Solid', dashArray: null },
  { id: 'dotted', label: 'Dotted', dashArray: '0.1 4.5' },
  { id: 'dashed', label: 'Dashed', dashArray: '6 4' },
  { id: 'dash-dot', label: 'Dash-Dot', dashArray: '6 3.5 0.5 3.5' },
  { id: 'custom-dash', label: 'Custom', dashArray: '10 3 2 3' },
];

function loadCustomStrokePresets() {
  try {
    const raw = localStorage.getItem(CUSTOM_STROKE_PRESETS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCustomStrokePresets(presets) {
  try {
    localStorage.setItem(CUSTOM_STROKE_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // ignore storage errors
  }
}

function StrokePreviewSample({ dashArray }) {
  return (
    <svg width="34" height="12" viewBox="0 0 34 12" fill="none" aria-hidden="true">
      <path
        d="M2 8 Q 10 2, 17 6 T 32 5"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeDasharray={dashArray || undefined}
      />
    </svg>
  );
}

export function StrokeStyleDropdown({
  value = 'solid',
  customDash = '',
  onChange,
  testIdPrefix = 'pencil',
}) {
  const [open, setOpen] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [customPresets, setCustomPresets] = useState(() => loadCustomStrokePresets());
  const [presetName, setPresetName] = useState('Custom Dash');
  const [dashVal, setDashVal] = useState('8');
  const [gapVal, setGapVal] = useState('5');
  const [popoverPos, setPopoverPos] = useState({ top: 76, left: 200 });
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open && !showAddForm) return undefined;
    const handleDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        setShowAddForm(false);
      }
    };
    document.addEventListener('mousedown', handleDocClick);
    return () => document.removeEventListener('mousedown', handleDocClick);
  }, [open, showAddForm]);

  const computePos = () => {
    if (!wrapRef.current) return;
    const r = wrapRef.current.getBoundingClientRect();
    const maxLeft = Math.max(8, window.innerWidth - 220);
    setPopoverPos({
      top: Math.min(window.innerHeight - 240, r.bottom + 4),
      left: Math.min(maxLeft, Math.max(8, r.left)),
    });
  };

  const activeBuiltin = BUILTIN_STROKE_OPTIONS.find((o) => o.id === value);
  const activeCustom =
    value === 'custom-dash' && customDash
      ? customPresets.find((p) => p.pattern === customDash)
      : null;
  const activeLabel = activeCustom?.name || activeBuiltin?.label || 'Solid';
  const activeDashPreview = activeCustom?.dashPreview || activeBuiltin?.dashArray || null;

  const handleSaveCustomPreset = () => {
    const d = Math.max(0.5, parseFloat(dashVal) || 8);
    const g = Math.max(0.5, parseFloat(gapVal) || 5);
    const pattern = `${d}, ${g}`;
    const newPreset = {
      id: `preset-${Date.now()}`,
      name: (presetName || `Dash ${d}/${g}`).trim(),
      pattern,
      dashPreview: `${d} ${g}`,
      dashLen: d,
      gapLen: g,
    };
    const next = [...customPresets, newPreset];
    setCustomPresets(next);
    saveCustomStrokePresets(next);
    onChange?.({
      strokeType: 'custom-dash',
      strokeDashLength: d,
      strokeGapLength: g,
      strokeCustomDash: pattern,
    });
    setShowAddForm(false);
    setOpen(false);
  };

  return (
    <div ref={wrapRef} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', position: 'relative' }}>
      <button
        type="button"
        onClick={() => {
          computePos();
          setShowAddForm(false);
          setOpen((v) => !v);
        }}
        data-testid={`${testIdPrefix}-stroke-type`}
        data-stroke-value={value}
        title="Stroke Style"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          height: '24px',
          padding: '0 7px',
          borderRadius: '4px',
          background: 'var(--ed-bg-input, #252A43)',
          border: '1px solid var(--ed-border, #303650)',
          color: 'var(--ed-text-primary, #F5F6FF)',
          fontSize: '0.73rem',
          fontWeight: 500,
          cursor: 'pointer',
          whiteSpace: 'nowrap',
        }}
      >
        <StrokePreviewSample dashArray={activeDashPreview} />
        <span>{activeLabel}</span>
        <ChevronDown size={11} />
      </button>

      <button
        type="button"
        onClick={() => {
          computePos();
          setOpen(false);
          setShowAddForm((v) => !v);
        }}
        title="Create Custom Stroke Preset"
        data-testid="add-custom-stroke-preset-btn"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '22px',
          height: '24px',
          borderRadius: '4px',
          background: showAddForm ? 'var(--ed-accent, #7c3aed)' : 'var(--ed-bg-input, #252A43)',
          border: '1px solid var(--ed-border, #303650)',
          color: 'var(--ed-text-primary, #F5F6FF)',
          cursor: 'pointer',
        }}
      >
        <Plus size={12} />
      </button>

      {open && (
        <div
          data-testid="stroke-style-popover"
          style={{
            position: 'fixed',
            top: popoverPos.top,
            left: popoverPos.left,
            width: '200px',
            background: '#171b30',
            border: '1px solid #303650',
            borderRadius: '8px',
            padding: '6px',
            boxShadow: '0 12px 28px rgba(0,0,0,0.55)',
            zIndex: 9999,
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
          }}
        >
          {BUILTIN_STROKE_OPTIONS.map((opt) => {
            const isSel = value === opt.id && !activeCustom;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`stroke-option-${opt.id}`}
                onClick={() => {
                  onChange?.({ strokeType: opt.id });
                  setOpen(false);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  padding: '6px 8px',
                  borderRadius: '5px',
                  border: 'none',
                  background: isSel ? 'rgba(124, 58, 237, 0.25)' : 'transparent',
                  color: '#F5F6FF',
                  fontSize: '0.75rem',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <StrokePreviewSample dashArray={opt.dashArray} />
                  <span>{opt.label}</span>
                </span>
                {isSel && <Check size={12} color="#a78bfa" />}
              </button>
            );
          })}

          {customPresets.length > 0 && (
            <div style={{ borderTop: '1px solid #303650', margin: '4px 0 2px', paddingTop: '4px' }}>
              <div style={{ fontSize: '0.65rem', color: '#94a3b8', padding: '0 8px 4px', textTransform: 'uppercase' }}>
                Custom Presets
              </div>
              {customPresets.map((cp) => {
                const isSel = value === 'custom-dash' && customDash === cp.pattern;
                return (
                  <button
                    key={cp.id}
                    type="button"
                    data-testid={`stroke-custom-preset-${cp.id}`}
                    onClick={() => {
                      onChange?.({
                        strokeType: 'custom-dash',
                        strokeDashLength: cp.dashLen,
                        strokeGapLength: cp.gapLen,
                        strokeCustomDash: cp.pattern,
                      });
                      setOpen(false);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      width: '100%',
                      padding: '6px 8px',
                      borderRadius: '5px',
                      border: 'none',
                      background: isSel ? 'rgba(124, 58, 237, 0.25)' : 'transparent',
                      color: '#F5F6FF',
                      fontSize: '0.75rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                      <StrokePreviewSample dashArray={cp.dashPreview} />
                      <span>{cp.name}</span>
                    </span>
                    {isSel && <Check size={12} color="#a78bfa" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {showAddForm && (
        <div
          data-testid="custom-stroke-preset-form"
          style={{
            position: 'fixed',
            top: popoverPos.top,
            left: popoverPos.left,
            width: '215px',
            background: '#171b30',
            border: '1px solid #303650',
            borderRadius: '8px',
            padding: '10px',
            boxShadow: '0 12px 28px rgba(0,0,0,0.55)',
            zIndex: 9999,
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            color: '#F5F6FF',
            fontSize: '0.74rem',
          }}
        >
          <div style={{ fontWeight: 600 }}>New Stroke Preset</div>
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="Preset name"
            data-testid="custom-stroke-name-input"
            style={{
              background: '#252A43',
              border: '1px solid #303650',
              borderRadius: '4px',
              padding: '4px 6px',
              color: '#F5F6FF',
              fontSize: '0.74rem',
            }}
          />
          <div style={{ display: 'flex', gap: '6px' }}>
            <label style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '0.68rem', color: '#94a3b8' }}>Dash (px)</span>
              <input
                type="number"
                min="0.5"
                max="100"
                step="0.5"
                value={dashVal}
                onChange={(e) => setDashVal(e.target.value)}
                data-testid="custom-stroke-dash-input"
                style={{
                  background: '#252A43',
                  border: '1px solid #303650',
                  borderRadius: '4px',
                  padding: '3px 6px',
                  color: '#F5F6FF',
                  fontSize: '0.74rem',
                  width: '100%',
                }}
              />
            </label>
            <label style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '0.68rem', color: '#94a3b8' }}>Gap (px)</span>
              <input
                type="number"
                min="0.5"
                max="100"
                step="0.5"
                value={gapVal}
                onChange={(e) => setGapVal(e.target.value)}
                data-testid="custom-stroke-gap-input"
                style={{
                  background: '#252A43',
                  border: '1px solid #303650',
                  borderRadius: '4px',
                  padding: '3px 6px',
                  color: '#F5F6FF',
                  fontSize: '0.74rem',
                  width: '100%',
                }}
              />
            </label>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              style={{
                padding: '4px 8px',
                borderRadius: '4px',
                border: '1px solid #303650',
                background: 'transparent',
                color: '#cbd5e1',
                fontSize: '0.72rem',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveCustomPreset}
              data-testid="save-custom-stroke-preset-btn"
              style={{
                padding: '4px 10px',
                borderRadius: '4px',
                border: 'none',
                background: '#7c3aed',
                color: '#ffffff',
                fontSize: '0.72rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
