import { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import {
  MousePointer,
  Square,
  Circle,
  Triangle,
  Minus,
  Star,
  Crop,
  Scaling,
  RotateCw,
  Layout,
  Pipette,
  Bandage,
  Paintbrush,
  PaintBucket,
  Type,
  Hand,
  ZoomIn,
  Wand2,
  Scissors,
  ArrowLeftRight,
  Rows,
  Columns,
  Hexagon,
  ArrowRight,
  Heart,
  Spline,
  Sparkles,
  Pen,
  ChevronLeft,
  ChevronRight,
  Pencil,
  ImagePlus,
} from 'lucide-react';
import styles from './LeftToolPanel.module.css';

export const MarqueeRectIcon = ({ size = 18, className, ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    <rect
      x="3.5"
      y="3.5"
      width="17"
      height="17"
      rx="1.5"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeDasharray="3 2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const EraserToolIcon = ({ size = 20, className, ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    <path
      d="M3.2 14.5L13.4 4.3C14.3 3.4 15.8 3.4 16.7 4.3L20.5 8.1C21.4 9 21.4 10.5 20.5 11.4L12.1 19.8H6.1L3.2 16.9C2.4 16.1 2.4 15.3 3.2 14.5Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M8.5 9.2L15.6 16.3L20.5 11.4C21.4 10.5 21.4 9 20.5 8.1L16.7 4.3C15.8 3.4 14.3 3.4 13.4 4.3L8.5 9.2Z"
      fill="currentColor"
      fillOpacity="0.25"
    />
    <path
      d="M8.5 9.2L15.6 16.3"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <path
      d="M6.1 19.8H21.2"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

export const BackgroundEraserIcon = ({ size = 20, className, ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    {/* Bold eraser body */}
    <path
      d="M2.8 11.2L10.8 3.2C11.7 2.3 13.1 2.3 14 3.2L17 6.2C17.9 7.1 17.9 8.5 17 9.4L10.2 16.2H5.6L2.8 13.4C2 12.6 2 12 2.8 11.2Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M7 7L13.1 13.1"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
    {/* High-contrast 2x2 transparency checkerboard */}
    <rect x="13" y="13" width="4.2" height="4.2" fill="currentColor" />
    <rect x="17.2" y="17.2" width="4.2" height="4.2" fill="currentColor" />
    <rect x="13" y="13" width="8.4" height="8.4" rx="1.2" stroke="currentColor" strokeWidth="1.8" />
  </svg>
);

export const MagicEraserIcon = ({ size = 20, className, ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    {/* Bold eraser body */}
    <path
      d="M2.8 15.2L10.5 7.5C11.4 6.6 12.8 6.6 13.7 7.5L16.5 10.3C17.4 11.2 17.4 12.6 16.5 13.5L10 20H5.4L2.8 17.4C2.1 16.7 2.1 15.9 2.8 15.2Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M6.8 11.2L12.6 17"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
    {/* Crisp magic sparkles */}
    <path
      d="M18.2 2.4L19.1 5.1L21.8 6L19.1 6.9L18.2 9.6L17.3 6.9L14.6 6L17.3 5.1L18.2 2.4Z"
      fill="currentColor"
    />
    <path
      d="M19.5 12.8L20.1 14.4L21.7 15L20.1 15.6L19.5 17.2L18.9 15.6L17.3 15L18.9 14.4L19.5 12.8Z"
      fill="currentColor"
    />
    <path d="M5.4 20H13.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const SmartBgRemoveIcon = ({ size = 18, className, ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    {/* Dashed smart extraction frame */}
    <rect
      x="3.5"
      y="4"
      width="15"
      height="16"
      rx="2"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeDasharray="3 2"
    />
    {/* Foreground subject cutout silhouette */}
    <circle cx="11" cy="9.7" r="2.2" fill="currentColor" />
    <path
      d="M6.8 17.5C7.1 14.8 8.8 13.6 11 13.6C13.2 13.6 14.9 14.8 15.2 17.5H6.8Z"
      fill="currentColor"
    />
    {/* AI segmentation sparkle */}
    <path
      d="M19.5 3.2L20.2 5.1L22.1 5.8L20.2 6.5L19.5 8.4L18.8 6.5L16.9 5.8L18.8 5.1L19.5 3.2Z"
      fill="currentColor"
    />
  </svg>
);

export const MarqueeEllipseIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
    <ellipse cx="12" cy="12" rx="8.5" ry="6.5" stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 2" strokeLinecap="round" />
  </svg>
);

export const LassoIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
    <ellipse cx="12" cy="10" rx="8" ry="5.5" stroke="currentColor" strokeWidth="1.6" />
    <circle cx="8" cy="15" r="1.4" fill="currentColor" />
    <path d="M8 15.5 C8 18.2, 10.8 19, 9.2 21.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const PolygonalLassoIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
    <polygon points="4,10 10,4 19,7 16,13 20,16 11,16 7,14" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    <circle cx="7.5" cy="14.5" r="1.3" fill="currentColor" />
    <path d="M7.5 15.5 C7.5 18.2, 10.5 19, 9 21.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const MagneticLassoIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
    <path d="M12 14.5 C7 14.5, 4 12, 4 9 C4 6, 7.5 4, 12 4 C16.5 4, 20 6, 20 9 C20 10.8, 18.8 12.2, 17 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    <circle cx="7.5" cy="13.8" r="1.2" fill="currentColor" />
    <path d="M7.5 14.8 C7.5 17.5, 10 18.5, 8.8 20.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M14 14.5 V18 A2.5 2.5 0 0 0 19 18 V14.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M14 15.5 H15.5 M17.5 15.5 H19" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const MagicWandIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
    <path d="M4 20 L14.5 9.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path d="M16 4 V7.5 M16 11.5 V14 M11 9 H13.5 M18.5 9 H21 M12.8 5.8 L14.5 7.5 M17.5 10.5 L19.2 12.2 M19.2 5.8 L17.5 7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const ObjectSelectionIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="1.5" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2" />
    <circle cx="11" cy="10" r="2.6" stroke="currentColor" strokeWidth="1.5" />
    <path d="M7 16.5 C7.5 14, 14.5 14, 15 16.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const GradientToolIcon = ({ size = 18, className, ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    <rect x="3" y="4" width="18" height="16" rx="3" stroke="currentColor" strokeWidth="1.6" />
    <rect x="5" y="6" width="7" height="12" rx="1.5" fill="currentColor" opacity="0.85" />
  </svg>
);

export const DirectSelectionIcon = ({ size = 18, className, ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    <polygon
      points="4,2 4,19 9,14 14,22 17,20 12,12 18,12"
      fill="#ffffff"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  </svg>
);

export const PathSelectionIcon = ({ size = 18, className, ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    {...props}
  >
    <polygon
      points="4,2 4,19 9,14 14,22 17,20 12,12 18,12"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
  </svg>
);

const PenNibBody = ({ shiftX = 0, shiftY = 0 }) => (
  <g transform={shiftX || shiftY ? `translate(${shiftX}, ${shiftY})` : undefined}>
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M19.5 4.2 L10.2 7.4 L7.8 14.3 L9.7 16.2 L16.6 13.8 Z M12.4 11.6 m-1.35 0 a1.35 1.35 0 1 0 2.7 0 a1.35 1.35 0 1 0 -2.7 0 M18.9 4.8 L13.4 11.1 L12.7 10.4 Z"
    />
    <path d="M4.6 17.6 L7.6 14.6 L9.4 16.4 L6.4 19.4 Z" fill="currentColor" />
  </g>
);

export const PenNibIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
    <PenNibBody />
  </svg>
);

export const FreeformPenIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
    <PenNibBody shiftX={0.5} shiftY={-1.5} />
    <path
      d="M3.5 19.5 C7.5 17, 10.5 21, 14.5 18.5 C17 17, 19 17.5, 21 16"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

export const PathCurveToolIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
    <path d="M4 18C4 10 10 6 20 6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    <path d="M4 18L4 10M20 6L13 6" stroke="currentColor" strokeWidth="1.1" strokeDasharray="2 1.5" opacity="0.7" />
    <rect x="2.3" y="16.3" width="3.4" height="3.4" rx="0.6" fill="currentColor" />
    <rect x="18.3" y="4.3" width="3.4" height="3.4" rx="0.6" fill="currentColor" />
    <circle cx="4" cy="10" r="1.4" stroke="currentColor" strokeWidth="1.2" fill="none" />
    <circle cx="13" cy="6" r="1.4" stroke="currentColor" strokeWidth="1.2" fill="none" />
  </svg>
);

export const SmoothArcIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} {...props}>
    <path d="M4 17C7 7 17 17 20 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <circle cx="4" cy="17" r="2" fill="currentColor" />
    <circle cx="20" cy="7" r="2" fill="currentColor" />
  </svg>
);

export const SolidLineCurveIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} {...props}>
    <path d="M4 18Q12 6 20 12" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
  </svg>
);

export const DottedLineCurveIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} {...props}>
    <path d="M4 18Q12 6 20 12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="0.1 4.4" />
  </svg>
);

export const DashedLineCurveIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} {...props}>
    <path d="M4 18Q12 6 20 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeDasharray="4.5 3.5" />
  </svg>
);

export const CurvaturePenIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
    <PenNibBody shiftX={-0.5} shiftY={-1.5} />
    <path d="M4 19.5 Q12.5 20.5, 19.5 13.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <circle cx="17.5" cy="15.5" r="1.8" fill="currentColor" />
  </svg>
);

export const PerspectiveCropIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
    <polygon points="5,5 19,3.5 20.5,19 3.5,20.5" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    <line x1="12" y1="4.2" x2="12" y2="19.8" stroke="currentColor" strokeWidth="1.2" opacity="0.75" />
    <line x1="4.3" y1="12.5" x2="19.7" y2="11.5" stroke="currentColor" strokeWidth="1.2" opacity="0.75" />
    <circle cx="5" cy="5" r="1.4" fill="currentColor" />
    <circle cx="19" cy="3.5" r="1.4" fill="currentColor" />
    <circle cx="20.5" cy="19" r="1.4" fill="currentColor" />
    <circle cx="3.5" cy="20.5" r="1.4" fill="currentColor" />
  </svg>
);

export const AddAnchorIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
    <PenNibBody shiftX={1.5} shiftY={1.5} />
    <path d="M5 2.5 V8.5 M2 5.5 H8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" />
  </svg>
);

export const DeleteAnchorIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
    <PenNibBody shiftX={1.5} shiftY={1.5} />
    <path d="M2 5.5 H8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" />
  </svg>
);

export const ConvertPointIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
    <PenNibBody shiftX={1.5} shiftY={1.5} />
    <path d="M2.5 8 L5.2 3 L8 8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const VerticalTypeIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
    <path d="M5 5 H15 M10 5 V18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path d="M19 6 V17 M16.5 14.5 L19 17.5 L21.5 14.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const TypeMaskHIcon = ({ size = 18, className, ...props }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} {...props}>
    <path d="M6 6 H18 M12 6 V18" stroke="currentColor" strokeWidth="2" strokeDasharray="2.2 2" strokeLinecap="round" />
  </svg>
);

export function LeftToolPanel({
  activeTool = 'move',
  onToolSelect,
  foregroundColor = '#000000',
  backgroundColor = '#FFFFFF',
  onForegroundColorChange,
  onBackgroundColorChange,
  onSwapColors,
  hasImage = false,
  onResetColors,
  isAssetsOpen = false,
  onToggleAssets,
}) {
  const [openFlyoutSlot, setOpenFlyoutSlot] = useState(null);
  const [selectedSlotTools, setSelectedSlotTools] = useState({});
  const [prevActiveTool, setPrevActiveTool] = useState(activeTool);
  const [tabletCollapsed, setTabletCollapsed] = useState(false);
  const panelRef = useRef(null);
  const flyoutMenuRef = useRef(null);
  const slotRefs = useRef({});
  const fgInputRef = useRef(null);
  const bgInputRef = useRef(null);
  const longPressTimerRef = useRef(null);

  const clampFlyoutElement = useCallback((slotId) => {
    const slotEl = slotRefs.current[slotId];
    const menuEl = flyoutMenuRef.current;
    if (!slotEl || !menuEl || typeof window === 'undefined') return;
    const slotRect = slotEl.getBoundingClientRect();
    const menuRect = menuEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const maxTop = Math.max(8, vh - menuRect.height - 8);
    const clampedTop = Math.max(8, Math.min(slotRect.top, maxTop));
    const clampedLeft = Math.min(slotRect.right + 6, Math.max(8, vw - menuRect.width - 8));
    menuEl.style.top = `${Math.round(clampedTop)}px`;
    menuEl.style.left = `${Math.round(clampedLeft)}px`;
    menuEl.style.visibility = 'visible';
  }, []);

  const openFlyoutForSlot = useCallback(
    (slotId, toggle = false) => {
      setOpenFlyoutSlot((prev) => (toggle && prev === slotId ? null : slotId));
    },
    []
  );

  useLayoutEffect(() => {
    if (!openFlyoutSlot) return undefined;
    clampFlyoutElement(openFlyoutSlot);
    const handleReposition = () => clampFlyoutElement(openFlyoutSlot);
    window.addEventListener('resize', handleReposition);
    return () => window.removeEventListener('resize', handleReposition);
  }, [openFlyoutSlot, clampFlyoutElement]);

  // Close flyouts on outside click or Escape
  useEffect(() => {
    function handleClickOutside(e) {
      const inPanel = panelRef.current?.contains(e.target);
      const inFlyout = flyoutMenuRef.current?.contains(e.target);
      if (!inPanel && !inFlyout) {
        setOpenFlyoutSlot(null);
      }
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setOpenFlyoutSlot(null);
      }
    }
    document.addEventListener('pointerdown', handleClickOutside);
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // System Eyedropper handler
  const handleEyedropper = async () => {
    if (!hasImage) return;
    if (window.EyeDropper) {
      try {
        const eyeDropper = new window.EyeDropper();
        const result = await eyeDropper.open();
        if (result?.sRGBHex) {
          onForegroundColorChange?.(result.sRGBHex);
        }
      } catch {
        // User cancelled
      }
    } else {
      if (fgInputRef.current) fgInputRef.current.click();
    }
  };

  const handleSelectTool = (toolId) => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    setOpenFlyoutSlot(null);
    if (!hasImage && toolId !== 'move') return;

    const ownerSlot = TOOL_SLOTS.flatMap((g) => g.slots).find((slot) =>
      slot.tools.some((t) => t.id === toolId)
    );
    if (ownerSlot) {
      setSelectedSlotTools((prev) =>
        prev[ownerSlot.id] === toolId ? prev : { ...prev, [ownerSlot.id]: toolId }
      );
    }

    if (toolId === 'eyedropper') {
      handleEyedropper();
      onToolSelect?.('eyedropper');
      return;
    }

    onToolSelect?.(toolId);
  };

  const handlePointerDown = (slotId, hasMultipleTools) => {
    if (!hasMultipleTools) return;
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
    }
    longPressTimerRef.current = setTimeout(() => {
      setOpenFlyoutSlot(slotId);
      longPressTimerRef.current = null;
    }, 400);
  };

  const handlePointerUpOrLeave = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  // Tool Slots Definitions organized into 5 Photoshop tool groups
  const TOOL_SLOTS = [
    // GROUP 1: Selection & Navigation
    {
      groupId: 'group-selection',
      slots: [
        {
          id: 'slot-move',
          defaultTool: 'move',
          tools: [
            { id: 'move', label: 'Move Tool', shortcut: 'V', icon: MousePointer },
          ],
        },
        {
          id: 'slot-direct-selection',
          defaultTool: 'direct-selection',
          tools: [
            { id: 'direct-selection', label: 'Direct Selection Tool', shortcut: 'A', icon: DirectSelectionIcon },
            { id: 'path-selection', label: 'Path Selection Tool', shortcut: 'Shift+A', icon: PathSelectionIcon },
          ],
        },
        {
          id: 'slot-marquee',
          defaultTool: 'marquee-rect',
          tools: [
            { id: 'marquee-rect', label: 'Rectangular Marquee Tool', shortcut: 'M', icon: MarqueeRectIcon },
            { id: 'marquee-ellipse', label: 'Elliptical Marquee Tool', shortcut: 'M', icon: MarqueeEllipseIcon },
          ],
        },
        {
          id: 'slot-lasso',
          defaultTool: 'lasso',
          tools: [
            { id: 'lasso', label: 'Lasso Tool', shortcut: 'L', icon: LassoIcon },
            { id: 'polygonal-lasso', label: 'Polygonal Lasso Tool', shortcut: 'L', icon: PolygonalLassoIcon },
            { id: 'magnetic-lasso', label: 'Magnetic Lasso Tool', shortcut: 'L', icon: MagneticLassoIcon },
            { id: 'magic-wand', label: 'Magic Wand Tool', shortcut: 'W', icon: MagicWandIcon },
            { id: 'object-selection', label: 'Object Selection Tool', shortcut: 'W', icon: ObjectSelectionIcon },
          ],
        },
      ],
    },

    // GROUP 2: Image Editing & Retouch
    {
      groupId: 'group-edit',
      slots: [
        {
          id: 'slot-crop',
          defaultTool: 'crop',
          tools: [
            { id: 'crop', label: 'Crop Tool', shortcut: 'C', icon: Crop },
            { id: 'perspective-crop', label: 'Perspective Crop', shortcut: 'C', icon: PerspectiveCropIcon },
            { id: 'resize', label: 'Image Size...', shortcut: 'Ctrl+Alt+I', icon: Scaling },
            { id: 'canvas', label: 'Canvas Size...', shortcut: 'Ctrl+Alt+C', icon: Layout },
            { id: 'rotate', label: 'Rotate & Flip...', shortcut: '', icon: RotateCw },
          ],
        },
        {
          id: 'slot-retouch',
          defaultTool: 'eyedropper',
          tools: [
            { id: 'eyedropper', label: 'Eyedropper Tool', shortcut: 'I', icon: Pipette },
            { id: 'patch', label: 'Patch Tool', shortcut: 'J', icon: Bandage },
            { id: 'spot-healing', label: 'Spot Healing Brush', shortcut: 'J', icon: Bandage },
          ],
        },
      ],
    },

    // GROUP 3: Drawing & Painting
    {
      groupId: 'group-paint',
      slots: [
        {
          id: 'slot-brush',
          defaultTool: 'brush',
          tools: [
            { id: 'brush', label: 'Brush Tool', shortcut: 'B', icon: Paintbrush },
            { id: 'pencil', label: 'Pencil Tool', shortcut: 'N', icon: Pencil },
          ],
        },
        {
          id: 'slot-pencil',
          defaultTool: 'smooth-arc',
          tools: [
            { id: 'smooth-arc', label: 'Smooth Arc Tool', shortcut: '', icon: SmoothArcIcon },
            { id: 'pencil-solid-line', label: 'Solid Line Tool', shortcut: '', icon: SolidLineCurveIcon },
            { id: 'pencil-dotted-line', label: 'Dotted Line Tool', shortcut: '', icon: DottedLineCurveIcon },
            { id: 'pencil-dashed-line', label: 'Dashed Line Tool', shortcut: '', icon: DashedLineCurveIcon },
          ],
        },
        {
          id: 'slot-eraser',
          defaultTool: 'eraser',
          tools: [
            { id: 'eraser', label: 'Eraser Tool', shortcut: 'E', icon: EraserToolIcon },
            { id: 'background-eraser', label: 'Background Eraser', shortcut: 'E', icon: BackgroundEraserIcon },
            { id: 'magic-eraser', label: 'Magic Eraser', shortcut: 'E', icon: MagicEraserIcon },
            { id: 'smart-bg-remover', label: 'Smart Background Remover', shortcut: '', icon: SmartBgRemoveIcon },
          ],
        },
        {
          id: 'slot-gradient-fill',
          defaultTool: 'gradient',
          tools: [
            { id: 'fill', label: 'Paint Bucket', shortcut: 'G', icon: PaintBucket },
            { id: 'gradient', label: 'Gradient', shortcut: 'G', icon: GradientToolIcon },
          ],
        },
      ],
    },

    // GROUP 4: Vector & Shapes
    {
      groupId: 'group-vector',
      slots: [
        {
          id: 'slot-pen',
          defaultTool: 'pen',
          tools: [
            { id: 'pen', label: 'Pen Tool', shortcut: 'P', icon: PenNibIcon },
            { id: 'path-curve', label: 'Path / Curve Tool', shortcut: 'P', icon: PathCurveToolIcon },
            { id: 'freeform-pen', label: 'Freeform Pen Tool', shortcut: '', icon: FreeformPenIcon },
            { id: 'curvature-pen', label: 'Curvature Pen Tool', shortcut: '', icon: CurvaturePenIcon },
            { id: 'add-anchor-point', label: 'Add Anchor Point Tool', shortcut: '', icon: AddAnchorIcon },
            { id: 'delete-anchor-point', label: 'Delete Anchor Point Tool', shortcut: '', icon: DeleteAnchorIcon },
            { id: 'convert-point', label: 'Convert Point Tool', shortcut: '', icon: ConvertPointIcon },
          ],
        },
        {
          id: 'slot-shape',
          defaultTool: 'rect',
          tools: [
            { id: 'rect', label: 'Rectangle Tool', shortcut: 'U', icon: Square },
            { id: 'rounded-rect', label: 'Rounded Rectangle', shortcut: 'U', icon: Square },
            { id: 'circle', label: 'Ellipse Tool', shortcut: 'Shift+U', icon: Circle },
            { id: 'triangle', label: 'Triangle Tool', shortcut: 'U', icon: Triangle },
            { id: 'polygon', label: 'Polygon Tool', shortcut: 'U', icon: Hexagon },
            { id: 'star', label: 'Star Tool', shortcut: 'U', icon: Star },
            { id: 'line', label: 'Line Tool', shortcut: 'U', icon: Minus },
            { id: 'arrow', label: 'Arrow Tool', shortcut: 'U', icon: ArrowRight },
            { id: 'custom-shape', label: 'Custom Shape Tool', shortcut: 'U', icon: Heart },
          ],
        },
      ],
    },

    // GROUP 5: Typography & View Navigation
    {
      groupId: 'group-text-view',
      slots: [
        {
          id: 'slot-text',
          defaultTool: 'text',
          tools: [
            { id: 'text', label: 'Type Tool', shortcut: 'T', icon: Type },
            { id: 'text-vertical', label: 'Vertical Type Tool', shortcut: 'T', icon: VerticalTypeIcon },
            { id: 'text-mask-h', label: 'Type Mask Tool', shortcut: '', icon: TypeMaskHIcon },
          ],
        },
        {
          id: 'slot-view',
          defaultTool: 'hand',
          tools: [
            { id: 'hand', label: 'Hand Tool', shortcut: 'H', icon: Hand },
            { id: 'zoom', label: 'Zoom Tool', shortcut: 'Z', icon: ZoomIn },
          ],
        },
      ],
    },
  ];

  // Sync remembered slot tool whenever activeTool changes externally (e.g. keyboard shortcut)
  if (activeTool !== prevActiveTool) {
    setPrevActiveTool(activeTool);
    if (activeTool) {
      const ownerSlot = TOOL_SLOTS.flatMap((g) => g.slots).find((slot) =>
        slot.tools.some((t) => t.id === activeTool)
      );
      if (ownerSlot && selectedSlotTools[ownerSlot.id] !== activeTool) {
        setSelectedSlotTools((prev) => ({ ...prev, [ownerSlot.id]: activeTool }));
      }
    }
  }

  return (
    <aside
      className={`${styles.leftToolPanel} ${tabletCollapsed ? styles.leftToolPanelCollapsed : ''}`}
      ref={panelRef}
      aria-label="Photoshop Tools Palette"
      data-testid="left-tool-panel"
    >
      <button
        type="button"
        className={styles.tabletCollapseBtn}
        onClick={() => setTabletCollapsed((p) => !p)}
        title={tabletCollapsed ? 'Expand tools' : 'Collapse tools'}
        aria-label={tabletCollapsed ? 'Expand tools' : 'Collapse tools'}
        data-testid="left-toolbar-tablet-toggle"
      >
        {tabletCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
      </button>

      {/* Scrollable Tool Groups */}
      <div className={styles.toolsScrollContainer}>
        {TOOL_SLOTS.map((group, groupIdx) => (
          <div key={group.groupId} className={styles.toolGroup}>
            {groupIdx > 0 && <div className={styles.groupDivider} aria-hidden="true" />}

            {group.slots.map((slot) => {
              // Find if activeTool is one of this slot's tools
              const activeSubTool = slot.tools.find((t) => t.id === activeTool);
              const rememberedSubTool = slot.tools.find((t) => t.id === selectedSlotTools[slot.id]);
              // Representative tool for the slot icon: active subtool, last selected subtool, or first tool
              const currentTool = activeSubTool || rememberedSubTool || slot.tools[0];
              const Icon = currentTool.icon;
              const isSlotActive = Boolean(activeSubTool);
              const hasMultipleTools = slot.tools.length > 1;
              const isFlyoutOpen = openFlyoutSlot === slot.id;

              return (
                <div
                  key={slot.id}
                  ref={(el) => {
                    if (el) slotRefs.current[slot.id] = el;
                    else delete slotRefs.current[slot.id];
                  }}
                  className={styles.toolSlot}
                >
                  <button
                    type="button"
                    className={`${styles.toolBtn} ${isSlotActive ? styles.toolBtnActive : ''}`}
                    onClick={() => handleSelectTool(currentTool.id)}
                    onPointerDown={() => handlePointerDown(slot.id, hasMultipleTools)}
                    onPointerUp={handlePointerUpOrLeave}
                    onPointerLeave={handlePointerUpOrLeave}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (hasMultipleTools) {
                        openFlyoutForSlot(slot.id, true);
                      }
                    }}
                    title={
                      hasImage
                        ? currentTool.id === 'pen'
                          ? 'Pen Tool (P) – Draw vector paths & closed shapes. Click start point to close. Ctrl+Enter to convert to selection.'
                          : `${currentTool.label}${currentTool.shortcut ? ` (${currentTool.shortcut})` : ''}`
                        : 'Open an image or create a canvas to use tools'
                    }
                    data-testid={`tool-${currentTool.id}`}
                    data-tool-id={currentTool.id}
                    data-tool-active={isSlotActive ? 'true' : 'false'}
                    disabled={!hasImage && currentTool.id !== 'move'}
                    aria-label={currentTool.label}
                  >
                    <Icon
                      size={['eraser', 'background-eraser', 'magic-eraser'].includes(currentTool.id) ? 19 : 16}
                      className={styles.toolIcon}
                    />

                    {/* Small corner triangle glyph for grouped tools with dedicated hit zone */}
                    {hasMultipleTools && (
                      <span
                        className={styles.cornerIndicatorZone}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          openFlyoutForSlot(slot.id, true);
                        }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                        }}
                        onContextMenu={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          openFlyoutForSlot(slot.id, true);
                        }}
                        title="Click or right-click to show more tools in this group"
                        data-testid={`corner-trigger-${slot.id}`}
                      >
                        <span className={styles.cornerIndicator} />
                      </span>
                    )}
                  </button>

                  {/* Flyout Popover for Grouped Tools */}
                  {hasMultipleTools && isFlyoutOpen && (
                    <div
                      ref={flyoutMenuRef}
                      className={styles.flyoutMenu}
                      role="menu"
                      data-testid={`flyout-${slot.id}`}
                      style={{ visibility: 'hidden', top: '8px', left: '48px' }}
                      onPointerDown={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                      onPointerMove={(e) => e.stopPropagation()}
                    >
                      {slot.tools.map((subTool) => {
                        const SubIcon = subTool.icon;
                        const isSubActive = activeTool === subTool.id;
                        return (
                          <button
                            key={subTool.id}
                            type="button"
                            role="menuitem"
                            className={`${styles.flyoutItem} ${isSubActive ? styles.flyoutItemActive : ''
                              }`}
                            disabled={!hasImage && subTool.id !== 'move'}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectTool(subTool.id);
                            }}
                            data-testid={`tool-${subTool.id}`}
                            data-tool-id={subTool.id}
                            aria-label={subTool.label}
                          >
                            <div className={styles.flyoutLeft}>
                              <SubIcon
                                size={['eraser', 'background-eraser', 'magic-eraser'].includes(subTool.id) ? 18 : 15}
                                className={styles.flyoutIcon}
                              />
                              <span>{subTool.label}</span>
                            </div>
                            {subTool.shortcut && (
                              <span className={styles.flyoutShortcut}>
                                {subTool.shortcut}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}

        {/* Global Assets Library Trigger */}
        <div className={styles.toolGroup}>
          <div className={styles.groupDivider} aria-hidden="true" />
          <div className={styles.toolSlotWrap}>
            <button
              type="button"
              className={`${styles.toolBtn} ${isAssetsOpen ? styles.toolBtnActive : ''}`}
              onClick={() => hasImage && onToggleAssets?.()}
              title="Assets Library"
              aria-label="Assets Library"
              aria-pressed={isAssetsOpen}
              disabled={!hasImage}
              data-testid="tool-assets"
            >
              <ImagePlus size={16} className={styles.toolIcon} />
            </button>
          </div>
        </div>
      </div>

      {/* -------------------------------------------------------------
          BOTTOM: Foreground / Background Color Swatches & Swap Tool
          ------------------------------------------------------------- */}
      <div className={styles.colorPaletteSection} data-testid="color-palette-section">
        <div className={styles.swatchStack}>
          {/* Background Swatch (Bottom Right) */}
          <button
            type="button"
            className={styles.bgSwatchBtn}
            style={{ backgroundColor: backgroundColor || '#FFFFFF' }}
            onClick={() => bgInputRef.current?.click()}
            title={`Background Color: ${backgroundColor} (Ctrl+Delete to fill)`}
            aria-label="Background Color Swatch"
            data-testid="bg-color-swatch"
          />

          {/* Foreground Swatch (Top Left) */}
          <button
            type="button"
            className={styles.fgSwatchBtn}
            style={{ backgroundColor: foregroundColor || '#000000' }}
            onClick={() => fgInputRef.current?.click()}
            title={`Foreground Color: ${foregroundColor} (Alt+Delete to fill)`}
            aria-label="Foreground Color Swatch"
            data-testid="fg-color-swatch"
          />

          {/* Hidden Color Inputs */}
          <input
            ref={fgInputRef}
            type="color"
            value={foregroundColor || '#000000'}
            onChange={(e) => onForegroundColorChange?.(e.target.value)}
            className={styles.hiddenColorInput}
            aria-hidden="true"
          />
          <input
            ref={bgInputRef}
            type="color"
            value={backgroundColor || '#FFFFFF'}
            onChange={(e) => onBackgroundColorChange?.(e.target.value)}
            className={styles.hiddenColorInput}
            aria-hidden="true"
          />
        </div>

        {/* Color Swap & Reset Row */}
        <div className={styles.colorControlsRow}>
          {/* Swap FG / BG */}
          <button
            type="button"
            className={styles.swapBtn}
            onClick={onSwapColors}
            title="Switch Foreground and Background Colors (X)"
            aria-label="Swap Colors"
            data-testid="btn-swap-colors"
          >
            <ArrowLeftRight size={11} />
          </button>

          {/* Reset Default (Black/White) */}
          <button
            type="button"
            className={styles.resetBtn}
            onClick={() => {
              if (onResetColors) onResetColors();
              else {
                onForegroundColorChange?.('#000000');
                onBackgroundColorChange?.('#FFFFFF');
              }
            }}
            title="Default Colors (Black & White - D)"
            aria-label="Default Colors"
            data-testid="btn-reset-colors"
          >
            <span style={{ fontSize: '10px', fontWeight: 800 }}>D</span>
          </button>
        </div>
      </div>
    </aside>
  );
}

export default LeftToolPanel;
