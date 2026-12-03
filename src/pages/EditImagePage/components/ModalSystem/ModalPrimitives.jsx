import { useRef } from 'react';
import { X } from 'lucide-react';
import styles from './Modal.module.css';

export function ModalHeader({
  icon: Icon = null,
  title,
  subtitle = '',
  titleId,
  onClose,
  closeDisabled = false,
  closeTestId,
  dragHandleProps = null,
  headerTestId,
  rightExtra = null,
}) {
  return (
    <div
      className={`${styles.modalHeader} ${dragHandleProps ? styles.modalHeaderDraggable : ''}`}
      data-testid={headerTestId}
      title={dragHandleProps ? 'Drag header to reposition' : undefined}
      {...(dragHandleProps || {})}
    >
      <div className={styles.headerLeft}>
        {Icon && (
          <div className={styles.iconBadge} aria-hidden="true">
            <Icon size={16} />
          </div>
        )}
        <div className={styles.headerTitles}>
          <h2 id={titleId} className={styles.modalTitle}>
            {title}
          </h2>
          {subtitle ? <p className={styles.modalSubtitle}>{subtitle}</p> : null}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }} data-no-drag="true">
        {rightExtra}
        {onClose && (
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            disabled={closeDisabled}
            aria-label="Close dialog"
            title="Close"
            data-testid={closeTestId}
          >
            <X size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

export function ModalFooter({ leftContent = null, children, className = '' }) {
  return (
    <div className={`${styles.modalFooter} ${className}`}>
      {leftContent ? <div className={styles.footerLeft}>{leftContent}</div> : <div />}
      <div className={styles.footerActions}>{children}</div>
    </div>
  );
}

/**
 * Interactive 0-360° Photoshop-style circular Angle Dial paired with numeric degree input.
 */
export function AngleDial({
  value = 135,
  onChange,
  dialTestId,
  inputTestId,
  disabled = false,
}) {
  const dialRef = useRef(null);
  const clampedAngle = Number.isFinite(Number(value)) ? ((Number(value) % 360) + 360) % 360 : 0;

  const updateAngleFromPointer = (clientX, clientY) => {
    const rect = dialRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rad = Math.atan2(clientY - cy, clientX - cx);
    let deg = Math.round((rad * 180) / Math.PI);
    deg = ((deg % 360) + 360) % 360;
    onChange?.(deg);
  };

  const handlePointerDown = (e) => {
    if (disabled) return;
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    const coords = e.touches?.[0] || e;
    updateAngleFromPointer(coords.clientX, coords.clientY);

    const handleMove = (mv) => {
      const mc = mv.touches?.[0] || mv;
      updateAngleFromPointer(mc.clientX, mc.clientY);
    };
    const handleUp = () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleUp);
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    window.addEventListener('touchmove', handleMove, { passive: true });
    window.addEventListener('touchend', handleUp);
  };

  return (
    <div className={styles.angleDialWrap}>
      <div
        ref={dialRef}
        className={styles.angleDial}
        onMouseDown={handlePointerDown}
        onTouchStart={handlePointerDown}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label="Angle"
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={clampedAngle}
        data-testid={dialTestId}
        title="Click and drag to adjust angle"
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
            e.preventDefault();
            onChange?.((clampedAngle + (e.shiftKey ? 15 : 1)) % 360);
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
            e.preventDefault();
            onChange?.((clampedAngle - (e.shiftKey ? 15 : 1) + 360) % 360);
          }
        }}
      >
        <div className={styles.angleDialCenter} />
        <div
          className={styles.angleDialHand}
          style={{ transform: `translateY(-50%) rotate(${clampedAngle}deg)` }}
        />
      </div>
      <div className={styles.inputWithSuffix} style={{ width: '74px' }}>
        <input
          type="number"
          min="0"
          max="360"
          disabled={disabled}
          value={clampedAngle}
          onChange={(e) => {
            const parsed = parseInt(e.target.value, 10);
            if (!Number.isNaN(parsed)) {
              onChange?.(((parsed % 360) + 360) % 360);
            }
          }}
          className={styles.numberInput}
          style={{ height: '30px', paddingRight: '22px', textAlign: 'right' }}
          data-testid={inputTestId}
        />
        <span className={styles.inputSuffix} style={{ right: '7px' }}>°</span>
      </div>
    </div>
  );
}
