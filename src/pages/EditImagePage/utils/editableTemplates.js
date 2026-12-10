/**
 * Native Editable Template Catalog for Photoshop Studio.
 * 50 genuinely distinct, non-flattened multi-layer templates across all categories.
 * Every template opens as a native Photoshop Studio document with independent
 * Background, Shape, Image/Vector Illustration, Text, and Group layers.
 */

import { generateSvgPath } from './vectorPathUtils.js';
import { PREMIUM_LOGO_TEMPLATES } from './logoTemplates.js';

import travelSandyShore from '../../../assets/demo-photos/travel-sandy-shore.jpg';
import travelTropicalPalms from '../../../assets/demo-photos/travel-tropical-palms.jpg';
import travelTropicalResort from '../../../assets/demo-photos/travel-tropical-resort.jpg';
import archModernTower from '../../../assets/demo-photos/arch-modern-tower.jpg';
import archMetropolitanGeom from '../../../assets/demo-photos/arch-metropolitan-geom.jpg';
import archSpiralStaircase from '../../../assets/demo-photos/arch-spiral-staircase.jpg';
import techMinimalDesk from '../../../assets/demo-photos/tech-minimal-desk.jpg';
import techFiberLights from '../../../assets/demo-photos/tech-fiber-lights.jpg';
import techCameraOptics from '../../../assets/demo-photos/tech-camera-optics.jpg';
import techCircuitMacro from '../../../assets/demo-photos/tech-circuit-macro.jpg';
import foodLattePastry from '../../../assets/demo-photos/food-latte-pastry.jpg';
import foodCoffeeLatte from '../../../assets/demo-photos/food-coffee-latte.jpg';
import foodEspressoCup from '../../../assets/demo-photos/food-espresso-cup.jpg';
import bizModernDesk from '../../../assets/demo-photos/biz-modern-desk.jpg';
import bizCoworkingMeeting from '../../../assets/demo-photos/biz-coworking-meeting.jpg';
import bizMinimalLaptop from '../../../assets/demo-photos/biz-minimal-laptop.jpg';
import peopleDesignerStudio from '../../../assets/demo-photos/people-designer-studio.jpg';
import peopleTrailRunner from '../../../assets/demo-photos/people-trail-runner.jpg';
import peopleArtistCraft from '../../../assets/demo-photos/people-artist-craft.jpg';
import natureAlpineLake from '../../../assets/demo-photos/nature-alpine-lake.jpg';
import natureForestSunbeams from '../../../assets/demo-photos/nature-forest-sunbeams.jpg';
import bgNightStars from '../../../assets/demo-photos/bg-night-stars.jpg';
import bgAbstractPainted from '../../../assets/demo-photos/bg-abstract-painted.jpg';
import texPastelPaper from '../../../assets/demo-photos/tex-pastel-paper.jpg';
import texMasonryBrick from '../../../assets/demo-photos/tex-masonry-brick.jpg';

export const TEMPLATE_CATEGORIES = [
  'All',
  'Logo',
  'Banner',
  'Flyer',
  'Social Media',
  'Poster',
  'Business',
  'One Page',
  'More',
];

// Helper for building clean, independently editable custom-path vector layers
const vecPath = (id, name, x, y, width, height, points, fillColor, strokeColor = 'transparent', strokeWidth = 0, closed = true, extra = {}) => ({
  id,
  name,
  type: 'shape',
  shapeType: 'custom-path',
  closed,
  x,
  y,
  width,
  height,
  pathWidth: width,
  pathHeight: height,
  points,
  pathData: generateSvgPath(points, closed),
  fillColor,
  strokeColor,
  strokeWidth,
  ...extra,
});

// Exact 4-point cubic Bezier circle helper for custom-path clipping frames
const circlePathPoints = (diameter) => {
  const r = diameter / 2;
  const k = Math.round(r * 0.5522847498 * 10) / 10;
  return [
    { x: r, y: 0, cp1: { x: r - k, y: 0 }, cp2: { x: r + k, y: 0 } },
    { x: diameter, y: r, cp1: { x: diameter, y: r - k }, cp2: { x: diameter, y: r + k } },
    { x: r, y: diameter, cp1: { x: r + k, y: diameter }, cp2: { x: r - k, y: diameter } },
    { x: 0, y: r, cp1: { x: 0, y: r + k }, cp2: { x: 0, y: r - k } },
  ];
};

export const EDITABLE_TEMPLATES = [
  ...PREMIUM_LOGO_TEMPLATES,

  // =========================================================================
  // 2. BANNER TEMPLATES (7 Distinct Wide Banners)
  // =========================================================================
  {
    id: 'digital-marketing-agency-banner',
    name: 'Digital Marketing Agency',
    category: 'Banner',
    width: 1200,
    height: 628,
    dpi: 72,
    aspect: '1.91:1',
    description: 'Corporate marketing agency banner with curved navy-gold dividers, team photo & editable CTA',
    background: { type: 'solid', color: '#0f1c36' },
    primaryTextLayerId: 'dma-headline-top',
    layers: [
      { id: 'dma-bg-rect', name: 'Navy Background', type: 'shape', shapeType: 'rect', x: 0, y: 0, width: 1200, height: 628, fillColor: '#0f1c36', strokeColor: 'transparent', strokeWidth: 0 },
      // Photo clipping boundary (from photo-clip-source, uniform 411x234 -> 1200x684 scale)
      vecPath('dma-photo-clip', 'Photo Clipping Boundary', 630, -34, 570, 696, [
        { x: 44, y: 1, cp2: { x: -14, y: 79 } },
        { x: 79, y: 301, cp1: { x: 24, y: 199 }, cp2: { x: 126, y: 389 } },
        { x: 123, y: 582, cp1: { x: 164, y: 488 }, cp2: { x: 97, y: 637 } },
        { x: 1, y: 695, cp1: { x: 47, y: 672 } },
        { x: 570, y: 695 },
        { x: 570, y: 1 },
      ], 'transparent', 'transparent', 0, true),
      { id: 'dma-team-photo', name: 'Team Photo', type: 'image', dataUrl: bizCoworkingMeeting, x: 630, y: 0, width: 570, height: 628, opacity: 100, clippingMask: true },
      // White Curved Divider (from white-divider)
      vecPath('dma-white-divider', 'White Curved Divider', 582, -28, 197, 684, [
        { x: 5, y: 0, cp2: { x: -7, y: 70 } },
        { x: 46, y: 243, cp1: { x: 8, y: 152 }, cp2: { x: 84, y: 333 } },
        { x: 151, y: 520, cp1: { x: 139, y: 424 }, cp2: { x: 160, y: 578 } },
        { x: 78, y: 684, cp1: { x: 122, y: 631 } },
        { x: 107, y: 684, cp2: { x: 160, y: 628 } },
        { x: 195, y: 506, cp1: { x: 206, y: 570 }, cp2: { x: 180, y: 409 } },
        { x: 92, y: 234, cp1: { x: 130, y: 324 }, cp2: { x: 54, y: 143 } },
        { x: 66, y: 0, cp1: { x: 43, y: 65 } },
      ], '#ffffff'),
      // Gold Curved Divider (from gold-divider)
      vecPath('dma-gold-divider', 'Gold Curved Divider', 535, -28, 200, 684, [
        { x: 2, y: 0, cp2: { x: -7, y: 79 } },
        { x: 52, y: 257, cp1: { x: 11, y: 167 }, cp2: { x: 93, y: 348 } },
        { x: 169, y: 535, cp1: { x: 157, y: 441 }, cp2: { x: 177, y: 596 } },
        { x: 101, y: 684, cp1: { x: 139, y: 643 } },
        { x: 125, y: 684, cp2: { x: 169, y: 631 } },
        { x: 198, y: 520, cp1: { x: 207, y: 578 }, cp2: { x: 186, y: 424 } },
        { x: 93, y: 243, cp1: { x: 131, y: 333 }, cp2: { x: 55, y: 152 } },
        { x: 52, y: 0, cp1: { x: 40, y: 70 } },
      ], '#f5a900'),
      // Dark Accent Divider (from dark-accent-divider)
      vecPath('dma-dark-accent-divider', 'Dark Accent Divider', 512, -28, 193, 684, [
        { x: 2, y: 0, cp2: { x: -4, y: 100 } },
        { x: 57, y: 289, cp1: { x: 16, y: 199 }, cp2: { x: 101, y: 386 } },
        { x: 171, y: 555, cp1: { x: 165, y: 479 }, cp2: { x: 177, y: 614 } },
        { x: 104, y: 684, cp1: { x: 136, y: 663 } },
        { x: 124, y: 684, cp2: { x: 162, y: 643 } },
        { x: 192, y: 535, cp1: { x: 200, y: 596 }, cp2: { x: 180, y: 441 } },
        { x: 75, y: 257, cp1: { x: 116, y: 348 }, cp2: { x: 34, y: 167 } },
        { x: 25, y: 0, cp1: { x: 16, y: 79 } },
      ], '#273044'),
      // Navy Panel (from navy-panel)
      vecPath('dma-navy-panel', 'Navy Panel', 0, -28, 675, 684, [
        { x: 0, y: 0 },
        { x: 514, y: 0, cp2: { x: 505, y: 100 } },
        { x: 564, y: 281, cp1: { x: 523, y: 196 }, cp2: { x: 610, y: 374 } },
        { x: 674, y: 555, cp1: { x: 674, y: 473 }, cp2: { x: 677, y: 614 } },
        { x: 604, y: 684, cp1: { x: 639, y: 660 } },
        { x: 0, y: 684 },
      ], '#0f1c36'),
      // Top-left editable logo
      { id: 'dma-logo-ring', name: 'Logo Outer Ring', type: 'shape', shapeType: 'circle', x: 72, y: 46, width: 46, height: 46, fillColor: 'transparent', strokeColor: '#f59e0b', strokeWidth: 2.5 },
      vecPath('dma-logo-sun', 'Logo Sunrise Half', 78, 52, 34, 17, [
        { x: 0, y: 17, cp2: { x: 0, y: 7 } },
        { x: 17, y: 0, cp1: { x: 7, y: 0 }, cp2: { x: 17, y: 0 } },
        { x: 34, y: 17, cp1: { x: 27, y: 0 }, cp2: { x: 34, y: 7 } },
      ], '#f59e0b'),
      { id: 'dma-logo-title', name: 'Logo Brand Name', type: 'text', text: 'Marketing', fontFamily: 'Montserrat', fontSize: 24, fontWeight: '800', color: '#ffffff', align: 'left', letterSpacing: 0.5, lineHeight: 1.1, x: 130, y: 46, width: 220, height: 30 },
      { id: 'dma-logo-sub', name: 'Logo Tagline', type: 'text', text: 'Tagline Goes Here', fontFamily: 'Inter', fontSize: 13, fontWeight: '400', color: '#94a3b8', align: 'left', letterSpacing: 0.5, lineHeight: 1.2, x: 130, y: 76, width: 220, height: 20 },
      // Main Hero Typography
      { id: 'dma-kicker', name: 'Intro Text', type: 'text', text: 'We Are', fontFamily: 'Montserrat', fontSize: 36, fontWeight: '400', color: '#e2e8f0', align: 'left', letterSpacing: 1, lineHeight: 1.15, x: 72, y: 136, width: 320, height: 44 },
      { id: 'dma-headline-top', name: 'Main Heading 1', type: 'text', text: 'Digital', fontFamily: 'Montserrat', fontSize: 64, fontWeight: '700', color: '#ffffff', align: 'left', letterSpacing: -0.5, lineHeight: 1.05, x: 72, y: 184, width: 420, height: 70 },
      { id: 'dma-headline-mid', name: 'Main Heading 2 (Accent)', type: 'text', text: 'Marketing', fontFamily: 'Montserrat', fontSize: 64, fontWeight: '800', color: '#f59e0b', align: 'left', letterSpacing: -0.5, lineHeight: 1.05, x: 72, y: 254, width: 450, height: 70 },
      { id: 'dma-headline-bot', name: 'Main Heading 3', type: 'text', text: 'Agency', fontFamily: 'Montserrat', fontSize: 64, fontWeight: '700', color: '#ffffff', align: 'left', letterSpacing: -0.5, lineHeight: 1.05, x: 72, y: 324, width: 420, height: 70 },
      { id: 'dma-quote', name: 'Supporting Quote', type: 'text', text: '"Share Your Ideas with the World"', fontFamily: 'Inter', fontSize: 19, fontWeight: '400', fontStyle: 'italic', color: '#cbd5e1', align: 'left', letterSpacing: 0.3, lineHeight: 1.3, x: 72, y: 412, width: 460, height: 30 },
      // CTA Button (Separate Shape + Text)
      {
        id: 'dma-cta-bg',
        name: 'CTA Button Background',
        type: 'shape',
        shapeType: 'rounded-rect',
        x: 72,
        y: 462,
        width: 178,
        height: 44,
        borderRadius: 22,
        fillColor: '#f59e0b',
        strokeColor: 'transparent',
        strokeWidth: 0,
        styles: { gradientOverlay: { enabled: true, color1: '#fbbf24', color2: '#d97706', angle: 90, opacity: 100, blendMode: 'normal' } },
      },
      { id: 'dma-cta-text', name: 'CTA Button Label', type: 'text', text: 'Book Now', fontFamily: 'Inter', fontSize: 18, fontWeight: '700', color: '#ffffff', align: 'center', letterSpacing: 0.5, lineHeight: 1.2, x: 72, y: 472, width: 178, height: 26 },
      // Social Icons & Contact Info
      { id: 'dma-soc-fb-bg', name: 'Social Icon 1', type: 'shape', shapeType: 'circle', x: 72, y: 534, width: 22, height: 22, fillColor: 'transparent', strokeColor: '#94a3b8', strokeWidth: 1.5 },
      { id: 'dma-soc-fb-txt', name: 'Social Icon 1 Glyph', type: 'text', text: 'f', fontFamily: 'Inter', fontSize: 12, fontWeight: '700', color: '#e2e8f0', align: 'center', letterSpacing: 0, lineHeight: 1, x: 72, y: 538, width: 22, height: 14 },
      { id: 'dma-soc-tw-bg', name: 'Social Icon 2', type: 'shape', shapeType: 'circle', x: 100, y: 534, width: 22, height: 22, fillColor: 'transparent', strokeColor: '#94a3b8', strokeWidth: 1.5 },
      { id: 'dma-soc-tw-txt', name: 'Social Icon 2 Glyph', type: 'text', text: 'x', fontFamily: 'Inter', fontSize: 11, fontWeight: '700', color: '#e2e8f0', align: 'center', letterSpacing: 0, lineHeight: 1, x: 100, y: 539, width: 22, height: 14 },
      { id: 'dma-soc-in-bg', name: 'Social Icon 3', type: 'shape', shapeType: 'circle', x: 128, y: 534, width: 22, height: 22, fillColor: 'transparent', strokeColor: '#94a3b8', strokeWidth: 1.5 },
      { id: 'dma-soc-in-txt', name: 'Social Icon 3 Glyph', type: 'text', text: 'in', fontFamily: 'Inter', fontSize: 10, fontWeight: '700', color: '#e2e8f0', align: 'center', letterSpacing: 0, lineHeight: 1, x: 128, y: 539, width: 22, height: 14 },
      { id: 'dma-soc-ig-bg', name: 'Social Icon 4', type: 'shape', shapeType: 'circle', x: 156, y: 534, width: 22, height: 22, fillColor: 'transparent', strokeColor: '#94a3b8', strokeWidth: 1.5 },
      { id: 'dma-soc-ig-txt', name: 'Social Icon 4 Glyph', type: 'text', text: 'ig', fontFamily: 'Inter', fontSize: 10, fontWeight: '700', color: '#e2e8f0', align: 'center', letterSpacing: 0, lineHeight: 1, x: 156, y: 539, width: 22, height: 14 },
      { id: 'dma-social-handle', name: 'Social Handle', type: 'text', text: '/ brandname', fontFamily: 'Inter', fontSize: 13, fontWeight: '500', color: '#cbd5e1', align: 'left', letterSpacing: 0.5, lineHeight: 1.2, x: 188, y: 537, width: 160, height: 18 },
      { id: 'dma-website', name: 'Website URL', type: 'text', text: 'www.websitename.com', fontFamily: 'Inter', fontSize: 14, fontWeight: '500', color: '#94a3b8', align: 'left', letterSpacing: 2, lineHeight: 1.2, x: 72, y: 568, width: 320, height: 20 },
    ],
  },
  {
    id: 'business-solutions-banner',
    name: 'Business Solutions Banner',
    category: 'Banner',
    width: 1640,
    height: 664,
    dpi: 72,
    aspect: '2.5:1',
    description: 'Corporate banner with architecture photo, purple overlay & clean typography',
    background: { type: 'linear', angle: 135, colors: ['#1e1b4b', '#3b0764'] },
    primaryTextLayerId: 'biz-heading',
    layers: [
      { id: 'biz-photo', name: 'Architecture Photo', type: 'image', dataUrl: archModernTower, x: 740, y: 0, width: 900, height: 664, opacity: 85 },
      { id: 'biz-overlay', name: 'Brand Tint Panel', type: 'shape', shapeType: 'rect', x: 0, y: 0, width: 1640, height: 664, fillColor: '#2e1065', strokeColor: 'transparent', strokeWidth: 0, opacity: 55 },
      { id: 'biz-accent', name: 'Accent Pill', type: 'shape', shapeType: 'rounded-rect', x: 96, y: 165, width: 110, height: 10, borderRadius: 5, fillColor: '#a855f7', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'biz-heading', name: 'Main Heading', type: 'text', text: 'BUSINESS\nSOLUTIONS', fontFamily: 'Montserrat', fontSize: 82, fontWeight: '900', color: '#ffffff', align: 'left', lineHeight: 1.05, x: 96, y: 205, width: 780, height: 190 },
      { id: 'biz-sub', name: 'Subtitle', type: 'text', text: 'Modern strategy, analytics and scalable digital infrastructure.', fontFamily: 'Inter', fontSize: 28, fontWeight: '500', color: '#e9d5ff', align: 'left', x: 96, y: 420, width: 720, height: 48 },
    ],
  },
  {
    id: 'banner-tech-keynote',
    name: 'Tech Summit Banner',
    category: 'Banner',
    width: 1600,
    height: 640,
    dpi: 72,
    aspect: '2.5:1',
    description: 'Futuristic conference header with fiber lights photo & event date pill',
    background: { type: 'linear', angle: 120, colors: ['#090d16', '#1e1b4b'] },
    primaryTextLayerId: 'tk-heading',
    layers: [
      { id: 'tk-photo', name: 'Fiber Lights Photo', type: 'image', dataUrl: techFiberLights, x: 0, y: 0, width: 1600, height: 640, opacity: 55 },
      { id: 'tk-pill', name: 'Event Date Pill', type: 'shape', shapeType: 'rounded-rect', x: 96, y: 130, width: 310, height: 48, borderRadius: 24, fillColor: '#0284c7', strokeColor: '#7dd3fc', strokeWidth: 2 },
      { id: 'tk-date', name: 'Event Date Text', type: 'text', text: 'OCT 24–26 • SAN FRANCISCO', fontFamily: 'Inter', fontSize: 18, fontWeight: '800', color: '#ffffff', align: 'center', x: 104, y: 142, width: 294, height: 28 },
      { id: 'tk-heading', name: 'Summit Title', type: 'text', text: 'FUTURE AI SUMMIT 2026', fontFamily: 'Montserrat', fontSize: 76, fontWeight: '900', color: '#ffffff', align: 'left', x: 96, y: 215, width: 1120, height: 96 },
      { id: 'tk-sub', name: 'Subtitle', type: 'text', text: 'Keynotes, live workshops & next-gen developer showcase.', fontFamily: 'Inter', fontSize: 28, fontWeight: '500', color: '#bae6fd', align: 'left', x: 96, y: 336, width: 920, height: 44 },
    ],
  },
  {
    id: 'banner-fashion-editorial',
    name: 'Spring Fashion Banner',
    category: 'Banner',
    width: 1600,
    height: 640,
    dpi: 72,
    aspect: '2.5:1',
    description: 'Editorial fashion campaign banner with studio portrait & minimalist frame',
    background: { type: 'linear', angle: 90, colors: ['#18181b', '#3f3f46'] },
    primaryTextLayerId: 'fa-heading',
    layers: [
      { id: 'fa-photo', name: 'Studio Portrait', type: 'image', dataUrl: peopleDesignerStudio, x: 820, y: 0, width: 780, height: 640 },
      { id: 'fa-frame', name: 'Editorial Frame', type: 'shape', shapeType: 'rect', x: 56, y: 56, width: 1488, height: 528, fillColor: 'transparent', strokeColor: '#fde68a', strokeWidth: 3 },
      { id: 'fa-heading', name: 'Season Title', type: 'text', text: 'SPRING\nCOLLECTION', fontFamily: 'Playfair Display', fontSize: 84, fontWeight: '800', color: '#ffffff', align: 'left', lineHeight: 1.05, x: 108, y: 150, width: 660, height: 196 },
      { id: 'fa-sub', name: 'Campaign Tagline', type: 'text', text: 'NEW ARRIVALS • UP TO 40% OFF', fontFamily: 'Inter', fontSize: 24, fontWeight: '700', color: '#fde68a', align: 'left', letterSpacing: 4, x: 108, y: 390, width: 620, height: 40 },
    ],
  },
  {
    id: 'banner-youtube-channel',
    name: 'Creator Channel Banner',
    category: 'Banner',
    width: 1600,
    height: 900,
    dpi: 72,
    aspect: '16:9',
    description: 'Widescreen creator channel cover with camera optics photo & subscribe badge',
    background: { type: 'linear', angle: 135, colors: ['#0f172a', '#4c1d95'] },
    primaryTextLayerId: 'yt-heading',
    layers: [
      { id: 'yt-photo', name: 'Camera Optics Photo', type: 'image', dataUrl: techCameraOptics, x: 0, y: 0, width: 1600, height: 900, opacity: 45 },
      { id: 'yt-heading', name: 'Channel Name', type: 'text', text: 'STUDIO CREATOR', fontFamily: 'Montserrat', fontSize: 96, fontWeight: '900', color: '#ffffff', align: 'center', letterSpacing: 4, x: 180, y: 340, width: 1240, height: 112 },
      { id: 'yt-pill', name: 'Schedule Badge', type: 'shape', shapeType: 'rounded-rect', x: 520, y: 486, width: 560, height: 64, borderRadius: 32, fillColor: '#873bfa', strokeColor: '#e9d5ff', strokeWidth: 2 },
      { id: 'yt-sub', name: 'Schedule Text', type: 'text', text: 'NEW TUTORIALS EVERY FRIDAY', fontFamily: 'Inter', fontSize: 24, fontWeight: '800', color: '#ffffff', align: 'center', letterSpacing: 3, x: 530, y: 504, width: 540, height: 34 },
    ],
  },
  {
    id: 'banner-linkedin-exec',
    name: 'LinkedIn Executive Cover',
    category: 'Banner',
    width: 1584,
    height: 396,
    dpi: 72,
    aspect: '4:1',
    description: 'Clean corporate LinkedIn header with desk photo & right-aligned branding',
    background: { type: 'linear', angle: 135, colors: ['#0f172a', '#1e293b'] },
    primaryTextLayerId: 'li-heading',
    layers: [
      { id: 'li-photo', name: 'Workspace Photo', type: 'image', dataUrl: bizModernDesk, x: 0, y: 0, width: 640, height: 396, opacity: 75 },
      { id: 'li-accent', name: 'Vertical Accent Line', type: 'shape', shapeType: 'rounded-rect', x: 690, y: 82, width: 8, height: 230, borderRadius: 4, fillColor: '#38bdf8', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'li-heading', name: 'Role & Headline', type: 'text', text: 'PRODUCT DESIGN & STRATEGY', fontFamily: 'Montserrat', fontSize: 48, fontWeight: '800', color: '#ffffff', align: 'left', x: 730, y: 120, width: 790, height: 68 },
      { id: 'li-sub', name: 'Subtitle', type: 'text', text: 'Helping SaaS teams ship intuitive, high-converting interfaces.', fontFamily: 'Inter', fontSize: 24, fontWeight: '500', color: '#cbd5e1', align: 'left', x: 730, y: 210, width: 780, height: 42 },
    ],
  },
  {
    id: 'banner-travel-escape',
    name: 'Tropical Escape Banner',
    category: 'Banner',
    width: 1600,
    height: 640,
    dpi: 72,
    aspect: '2.5:1',
    description: 'Resort promotion banner with tropical photo, scrim & book-now CTA',
    background: { type: 'linear', angle: 120, colors: ['#064e3b', '#0f172a'] },
    primaryTextLayerId: 'te-heading',
    layers: [
      { id: 'te-photo', name: 'Resort Photo', type: 'image', dataUrl: travelTropicalResort, x: 0, y: 0, width: 1600, height: 640, opacity: 70 },
      { id: 'te-scrim', name: 'Left Contrast Scrim', type: 'shape', shapeType: 'rect', x: 0, y: 0, width: 820, height: 640, fillColor: '#022c22', strokeColor: 'transparent', strokeWidth: 0, opacity: 72 },
      { id: 'te-heading', name: 'Headline', type: 'text', text: 'ISLAND GETAWAYS', fontFamily: 'Montserrat', fontSize: 70, fontWeight: '900', color: '#ffffff', align: 'left', x: 84, y: 175, width: 700, height: 88 },
      { id: 'te-sub', name: 'Offer Details', type: 'text', text: 'ALL-INCLUSIVE PACKAGES STARTING AT $699', fontFamily: 'Inter', fontSize: 24, fontWeight: '700', color: '#6ee7b7', align: 'left', letterSpacing: 2, x: 84, y: 285, width: 660, height: 40 },
      { id: 'te-cta', name: 'CTA Button', type: 'shape', shapeType: 'rounded-rect', x: 84, y: 365, width: 250, height: 66, borderRadius: 12, fillColor: '#10b981', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'te-cta-t', name: 'CTA Text', type: 'text', text: 'BOOK NOW', fontFamily: 'Inter', fontSize: 24, fontWeight: '800', color: '#022c22', align: 'center', x: 94, y: 382, width: 230, height: 34 },
    ],
  },

  // =========================================================================
  // 3. FLYER TEMPLATES
  // =========================================================================
  {
    id: 'premium-travel-escape-flyer',
    name: 'Premium Travel Escape',
    category: 'Flyer',
    width: 1000,
    height: 1414,
    dpi: 300,
    aspect: '1000:1414',
    description: 'A4 travel agency promotional flyer with curved navy-orange ribbons, clipped circular destination frames & 50% OFF badge',
    background: { type: 'solid', color: '#f8fafc' },
    primaryTextLayerId: 'pte-main-heading',
    layers: [
      { id: 'pte-background', name: 'Background', type: 'shape', shapeType: 'rect', x: 0, y: 0, width: 1000, height: 1414, fillColor: '#f8fafc', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'pte-main-photo', name: 'Main Destination Photo', type: 'image', dataUrl: travelTropicalResort, x: 0, y: 0, width: 1000, height: 675, opacity: 100 },
      // Top-left deep navy curved panel
      vecPath('pte-top-navy-panel', 'Top Left Navy Panel', 0, 0, 530, 265, [
        { x: 0, y: 0 },
        { x: 530, y: 0, cp2: { x: 468, y: 142 } },
        { x: 0, y: 265, cp1: { x: 345, y: 232 }, cp2: { x: 145, y: 262 } },
      ], '#08254f'),
      // Brand Logo Icon (paper plane) + Brand Name
      vecPath('pte-brand-logo-icon', 'Brand Logo Icon', 46, 52, 92, 74, [
        { x: 0, y: 28 },
        { x: 92, y: 0 },
        { x: 52, y: 74 },
        { x: 38, y: 42 },
      ], '#f97316'),
      vecPath('pte-brand-logo-fold', 'Brand Logo Fold', 84, 52, 54, 74, [
        { x: 54, y: 0 },
        { x: 14, y: 74 },
        { x: 0, y: 42 },
      ], '#ea580c'),
      { id: 'pte-brand-name', name: 'Brand Name', type: 'text', text: 'TravelEdge', fontFamily: 'Montserrat', fontSize: 40, fontWeight: '800', color: '#ffffff', align: 'left', letterSpacing: -0.5, lineHeight: 1.1, x: 152, y: 50, width: 320, height: 48 },
      { id: 'pte-brand-tagline', name: 'Brand Tagline', type: 'text', text: 'TRAVEL AGENCY', fontFamily: 'Inter', fontSize: 15, fontWeight: '600', color: '#cbd5e1', align: 'left', letterSpacing: 4.5, lineHeight: 1.2, x: 154, y: 98, width: 300, height: 24 },
      // Orange Curved Ribbon sweeping along right edge to left
      vecPath('pte-orange-ribbon', 'Orange Curved Ribbon', 0, 0, 1000, 665, [
        { x: 974, y: 0, cp2: { x: 942, y: 185 } },
        { x: 635, y: 438, cp1: { x: 825, y: 335 }, cp2: { x: 745, y: 382 } },
        { x: 0, y: 612, cp1: { x: 405, y: 558 }, cp2: { x: 155, y: 635 } },
        { x: 0, y: 655 },
        { x: 695, y: 472, cp1: { x: 195, y: 678 }, cp2: { x: 465, y: 595 } },
        { x: 1000, y: 192, cp1: { x: 882, y: 368 }, cp2: { x: 982, y: 258 } },
        { x: 1000, y: 0 },
      ], '#f97316'),
      // Navy Curved Ribbon parallel below the orange ribbon
      vecPath('pte-navy-ribbon', 'Navy Curved Ribbon', 0, 192, 1000, 505, [
        { x: 1000, y: 0, cp2: { x: 948, y: 104 } },
        { x: 672, y: 292, cp1: { x: 832, y: 202 }, cp2: { x: 755, y: 246 } },
        { x: 0, y: 462, cp1: { x: 452, y: 416 }, cp2: { x: 192, y: 482 } },
        { x: 0, y: 505 },
        { x: 1000, y: 505 },
        { x: 1000, y: 122 },
      ], '#08254f'),
      // Main White Curve separating upper photo/ribbons from lower content
      vecPath('pte-main-white-curve', 'Main White Curve', 0, 315, 1000, 1099, [
        { x: 0, y: 300, cp2: { x: 112, y: 356 } },
        { x: 382, y: 356, cp1: { x: 222, y: 376 }, cp2: { x: 295, y: 368 } },
        { x: 1000, y: 0, cp1: { x: 615, y: 325 }, cp2: { x: 872, y: 205 } },
        { x: 1000, y: 1099 },
        { x: 0, y: 1099 },
      ], '#ffffff'),
      // Circular Photo Frame 1 + Clipped Photo 1 (left, smaller)
      vecPath('pte-photo-frame-1', 'Circular Photo Frame 1', 218, 392, 286, 286, circlePathPoints(286), '#ffffff', '#ffffff', 18, true, {
        styles: { dropShadow: { enabled: true, color: '#0f172a', opacity: 0.24, blur: 20, offsetX: 0, offsetY: 8 } },
      }),
      { id: 'pte-photo-1', name: 'Circular Photo 1', type: 'image', dataUrl: travelTropicalPalms, x: 218, y: 392, width: 286, height: 286, opacity: 100, clippingMask: true },
      // Circular Photo Frame 2 + Clipped Photo 2 (right, larger)
      vecPath('pte-photo-frame-2', 'Circular Photo Frame 2', 514, 290, 380, 380, circlePathPoints(380), '#ffffff', '#ffffff', 20, true, {
        styles: { dropShadow: { enabled: true, color: '#0f172a', opacity: 0.28, blur: 24, offsetX: 0, offsetY: 10 } },
      }),
      { id: 'pte-photo-2', name: 'Circular Photo 2', type: 'image', dataUrl: travelSandyShore, x: 514, y: 290, width: 380, height: 380, opacity: 100, clippingMask: true },
      // Main Headline ("TRAVEL" with orange-to-navy treatment) + Secondary Heading + Description
      {
        id: 'pte-main-heading',
        name: 'Main Heading',
        type: 'text',
        text: 'TRAVEL',
        fontFamily: 'Montserrat',
        fontSize: 132,
        fontWeight: '900',
        color: '#f97316',
        align: 'left',
        letterSpacing: -2,
        lineHeight: 0.95,
        x: 52,
        y: 746,
        width: 600,
        height: 132,
        styles: {
          gradientOverlay: { enabled: true, angle: 180, color1: '#ff7a00', color2: '#08254f', opacity: 100 },
        },
      },
      { id: 'pte-secondary-heading', name: 'Secondary Heading', type: 'text', text: 'EXPLORE THE WORLD', fontFamily: 'Montserrat', fontSize: 44, fontWeight: '900', color: '#08254f', align: 'left', letterSpacing: 0.5, lineHeight: 1.15, x: 52, y: 892, width: 610, height: 56 },
      { id: 'pte-description', name: 'Description', type: 'text', text: 'Discover amazing destinations, incredible cultures and unforgettable experiences with our exclusive travel packages.', fontFamily: 'Inter', fontSize: 22, fontWeight: '500', color: '#334155', align: 'left', lineHeight: 1.45, x: 52, y: 970, width: 565, height: 115 },
      // Offer Badge ("UP TO 50% OFF")
      {
        id: 'pte-offer-badge',
        name: 'Offer Badge',
        type: 'shape',
        shapeType: 'circle',
        x: 668,
        y: 786,
        width: 292,
        height: 292,
        fillColor: '#08254f',
        strokeColor: '#ffffff',
        strokeWidth: 8,
        styles: { dropShadow: { enabled: true, color: '#0f172a', opacity: 0.22, blur: 18, offsetX: 0, offsetY: 6 } },
      },
      { id: 'pte-offer-badge-ring', name: 'Offer Badge Inner Ring', type: 'shape', shapeType: 'circle', x: 684, y: 802, width: 260, height: 260, fillColor: 'transparent', strokeColor: '#64748b', strokeWidth: 2 },
      { id: 'pte-offer-pill', name: 'Offer Badge Pill', type: 'shape', shapeType: 'rounded-rect', x: 746, y: 836, width: 136, height: 38, borderRadius: 19, fillColor: '#f97316', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'pte-offer-upto', name: 'Offer Badge Up To', type: 'text', text: 'UP TO', fontFamily: 'Montserrat', fontSize: 21, fontWeight: '800', color: '#ffffff', align: 'center', letterSpacing: 1.5, x: 746, y: 842, width: 136, height: 28 },
      { id: 'pte-offer-pct', name: 'Offer Badge Percentage', type: 'text', text: '50%', fontFamily: 'Montserrat', fontSize: 84, fontWeight: '900', color: '#ffffff', align: 'center', letterSpacing: -2, lineHeight: 1, x: 684, y: 882, width: 260, height: 90 },
      { id: 'pte-offer-off', name: 'Offer Badge Off', type: 'text', text: 'OFF', fontFamily: 'Montserrat', fontSize: 42, fontWeight: '900', color: '#f97316', align: 'center', letterSpacing: 1, lineHeight: 1, x: 714, y: 974, width: 200, height: 48 },
      // Footer Curved Orange Accent + Dark Navy Footer Shape
      vecPath('pte-footer-orange', 'Footer Orange Accent', 0, 1172, 706, 242, [
        { x: 0, y: 24, cp2: { x: 250, y: -10 } },
        { x: 560, y: 65, cp1: { x: 430, y: 2 }, cp2: { x: 515, y: 32 } },
        { x: 706, y: 242, cp1: { x: 645, y: 122 }, cp2: { x: 688, y: 186 } },
        { x: 0, y: 242 },
      ], '#f97316'),
      vecPath('pte-footer-shape', 'Footer Shape', 0, 1188, 634, 226, [
        { x: 0, y: 20, cp2: { x: 225, y: -12 } },
        { x: 505, y: 62, cp1: { x: 390, y: 2 }, cp2: { x: 465, y: 28 } },
        { x: 634, y: 226, cp1: { x: 582, y: 118 }, cp2: { x: 622, y: 178 } },
        { x: 0, y: 226 },
      ], '#08254f'),
      // Footer Contact Details
      { id: 'pte-contact-badge', name: 'Contact Icon Badge', type: 'shape', shapeType: 'circle', x: 56, y: 1230, width: 46, height: 46, fillColor: '#f97316', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'pte-contact-heading', name: 'Contact Heading', type: 'text', text: 'CONTACT US', fontFamily: 'Montserrat', fontSize: 30, fontWeight: '800', color: '#ffffff', align: 'left', letterSpacing: 1, lineHeight: 1.15, x: 116, y: 1236, width: 340, height: 38 },
      { id: 'pte-contact-divider', name: 'Contact Divider', type: 'shape', shapeType: 'rect', x: 56, y: 1288, width: 385, height: 2, fillColor: '#334155', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'pte-email', name: 'Email', type: 'text', text: 'yourmail@mail.com', fontFamily: 'Inter', fontSize: 22, fontWeight: '500', color: '#f1f5f9', align: 'left', lineHeight: 1.25, x: 116, y: 1304, width: 380, height: 32 },
      { id: 'pte-phone', name: 'Phone', type: 'text', text: '+12 356 6789', fontFamily: 'Inter', fontSize: 22, fontWeight: '600', color: '#f1f5f9', align: 'left', lineHeight: 1.25, x: 116, y: 1348, width: 380, height: 32 },
      // Social Icons Section (bottom right)
      { id: 'pte-social-divider', name: 'Social Divider', type: 'shape', shapeType: 'rect', x: 722, y: 1236, width: 4, height: 112, fillColor: '#f97316', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'pte-social-label', name: 'Follow Us Label', type: 'text', text: 'Follow Us', fontFamily: 'Montserrat', fontSize: 24, fontWeight: '800', color: '#08254f', align: 'left', lineHeight: 1.2, x: 744, y: 1236, width: 200, height: 32 },
      { id: 'pte-social-icons', name: 'Social Icons', type: 'shape', shapeType: 'circle', x: 744, y: 1286, width: 46, height: 46, fillColor: '#08254f', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'pte-social-icon-ig', name: 'Social Icon Instagram', type: 'shape', shapeType: 'rounded-rect', x: 808, y: 1286, width: 46, height: 46, borderRadius: 12, fillColor: 'transparent', strokeColor: '#08254f', strokeWidth: 4 },
      { id: 'pte-social-icon-fb', name: 'Social Icon Facebook', type: 'shape', shapeType: 'circle', x: 872, y: 1286, width: 46, height: 46, fillColor: '#08254f', strokeColor: 'transparent', strokeWidth: 0 },
    ],
  },
  {
    id: 'gourmet-cafe-flyer',
    name: 'Delicious Cafe & Bakery',
    category: 'Flyer',
    width: 1080,
    height: 1350,
    dpi: 300,
    aspect: '4:5',
    description: 'Food flyer with hero photo, 30% OFF badge, bold title & call-to-action pill',
    background: { type: 'linear', angle: 165, colors: ['#27140b', '#451a03', '#140905'] },
    primaryTextLayerId: 'cafe-heading',
    layers: [
      { id: 'cafe-photo', name: 'Featured Food Photo', type: 'image', dataUrl: foodLattePastry, x: 90, y: 420, width: 900, height: 600 },
      { id: 'cafe-tag', name: 'Top Tagline', type: 'text', text: 'Freshly Crafted', fontFamily: 'Playfair Display', fontSize: 54, fontWeight: '700', fontStyle: 'italic', color: '#fbbf24', align: 'center', x: 140, y: 110, width: 800, height: 76 },
      { id: 'cafe-heading', name: 'Main Heading', type: 'text', text: 'ARTISAN CAFE', fontFamily: 'Montserrat', fontSize: 98, fontWeight: '900', color: '#ffffff', align: 'center', letterSpacing: 3, x: 90, y: 200, width: 900, height: 120 },
      { id: 'cafe-badge', name: 'Discount Badge', type: 'shape', shapeType: 'circle', x: 770, y: 830, width: 210, height: 210, fillColor: '#dc2626', strokeColor: '#fef08a', strokeWidth: 6, rotation: -8 },
      { id: 'cafe-badge-t', name: 'Discount Label', type: 'text', text: '30% OFF', fontFamily: 'Montserrat', fontSize: 42, fontWeight: '900', color: '#ffffff', align: 'center', x: 785, y: 905, width: 180, height: 60, rotation: -8 },
      { id: 'cafe-cta', name: 'CTA Button Shape', type: 'shape', shapeType: 'rounded-rect', x: 320, y: 1120, width: 440, height: 92, borderRadius: 46, fillColor: '#f59e0b', strokeColor: '#fef08a', strokeWidth: 2 },
      { id: 'cafe-cta-t', name: 'CTA Label', type: 'text', text: 'ORDER TODAY', fontFamily: 'Poppins', fontSize: 34, fontWeight: '800', color: '#1c0f0a', align: 'center', letterSpacing: 2, x: 340, y: 1144, width: 400, height: 46 },
    ],
  },
  {
    id: 'flyer-music-festival',
    name: 'Neon Night Music Flyer',
    category: 'Flyer',
    width: 1080,
    height: 1350,
    dpi: 300,
    aspect: '4:5',
    description: 'Concert flyer with night sky backdrop, neon borders & lineup typography',
    background: { type: 'linear', angle: 160, colors: ['#1e1b4b', '#3b0764', '#090d16'] },
    primaryTextLayerId: 'mf-heading',
    layers: [
      { id: 'mf-photo', name: 'Night Stars Backdrop', type: 'image', dataUrl: bgNightStars, x: 0, y: 0, width: 1080, height: 1350, opacity: 60 },
      { id: 'mf-frame', name: 'Neon Frame', type: 'shape', shapeType: 'rounded-rect', x: 70, y: 70, width: 940, height: 1210, borderRadius: 24, fillColor: 'transparent', strokeColor: '#e879f9', strokeWidth: 6 },
      { id: 'mf-heading', name: 'Festival Title', type: 'text', text: 'MIDNIGHT\nPULSE', fontFamily: 'Montserrat', fontSize: 136, fontWeight: '900', color: '#ffffff', align: 'center', lineHeight: 0.96, x: 100, y: 240, width: 880, height: 280 },
      { id: 'mf-sub', name: 'Date & Venue', type: 'text', text: 'SATURDAY AUG 18 • SKYLINE ARENA', fontFamily: 'Inter', fontSize: 30, fontWeight: '700', color: '#38bdf8', align: 'center', letterSpacing: 4, x: 120, y: 600, width: 840, height: 48 },
      { id: 'mf-pill', name: 'Tickets Pill', type: 'shape', shapeType: 'rounded-rect', x: 290, y: 1040, width: 500, height: 96, borderRadius: 48, fillColor: '#d946ef', strokeColor: '#ffffff', strokeWidth: 2 },
      { id: 'mf-cta', name: 'Tickets CTA', type: 'text', text: 'GET PASSES NOW', fontFamily: 'Montserrat', fontSize: 32, fontWeight: '900', color: '#ffffff', align: 'center', x: 310, y: 1066, width: 460, height: 44 },
    ],
  },
  {
    id: 'flyer-fitness-bootcamp',
    name: 'Fitness Bootcamp Flyer',
    category: 'Flyer',
    width: 1080,
    height: 1350,
    dpi: 300,
    aspect: '4:5',
    description: 'Athletic event flyer with runner photo, orange accent card & bold callout',
    background: { type: 'linear', angle: 165, colors: ['#18181b', '#09090b'] },
    primaryTextLayerId: 'fb-heading',
    layers: [
      { id: 'fb-photo', name: 'Runner Action Photo', type: 'image', dataUrl: peopleTrailRunner, x: 0, y: 0, width: 1080, height: 780 },
      { id: 'fb-panel', name: 'Info Panel', type: 'shape', shapeType: 'rounded-rect', x: 64, y: 720, width: 952, height: 560, borderRadius: 28, fillColor: '#18181b', strokeColor: '#f97316', strokeWidth: 5 },
      { id: 'fb-heading', name: 'Bootcamp Title', type: 'text', text: '6-WEEK TRANSFORMATION', fontFamily: 'Montserrat', fontSize: 64, fontWeight: '900', color: '#ffffff', align: 'center', x: 96, y: 780, width: 888, height: 86 },
      { id: 'fb-sub', name: 'Schedule Details', type: 'text', text: 'MON / WED / FRI • 6:30 AM & 6:00 PM', fontFamily: 'Inter', fontSize: 28, fontWeight: '700', color: '#fb923c', align: 'center', letterSpacing: 2, x: 110, y: 900, width: 860, height: 46 },
      { id: 'fb-cta', name: 'Join Button', type: 'shape', shapeType: 'rounded-rect', x: 310, y: 1060, width: 460, height: 88, borderRadius: 16, fillColor: '#f97316', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'fb-cta-t', name: 'Join Label', type: 'text', text: 'CLAIM FREE TRIAL', fontFamily: 'Montserrat', fontSize: 30, fontWeight: '900', color: '#09090b', align: 'center', x: 320, y: 1084, width: 440, height: 42 },
    ],
  },
  {
    id: 'flyer-grand-opening',
    name: 'Gallery Grand Opening',
    category: 'Flyer',
    width: 1080,
    height: 1350,
    dpi: 300,
    aspect: '4:5',
    description: 'Artistic opening night invitation flyer with abstract painted backdrop & gold border',
    background: { type: 'linear', angle: 135, colors: ['#3b0764', '#0f172a'] },
    primaryTextLayerId: 'go-heading',
    layers: [
      { id: 'go-art', name: 'Abstract Artwork', type: 'image', dataUrl: bgAbstractPainted, x: 90, y: 90, width: 900, height: 620 },
      { id: 'go-frame', name: 'Gold Frame', type: 'shape', shapeType: 'rect', x: 90, y: 90, width: 900, height: 1170, fillColor: 'transparent', strokeColor: '#fbbf24', strokeWidth: 5 },
      { id: 'go-heading', name: 'Main Title', type: 'text', text: 'GRAND OPENING', fontFamily: 'Playfair Display', fontSize: 82, fontWeight: '800', color: '#fef08a', align: 'center', letterSpacing: 3, x: 120, y: 785, width: 840, height: 100 },
      { id: 'go-sub', name: 'Event Details', type: 'text', text: 'MODERN ART & DESIGN SHOWCASE • 7 PM', fontFamily: 'Inter', fontSize: 26, fontWeight: '600', color: '#f8fafc', align: 'center', letterSpacing: 3, x: 130, y: 925, width: 820, height: 44 },
    ],
  },
  {
    id: 'flyer-workshop',
    name: 'Design Workshop Flyer',
    category: 'Flyer',
    width: 1080,
    height: 1350,
    dpi: 300,
    aspect: '4:5',
    description: 'Corporate seminar flyer with coworking photo & structured speaker badge',
    background: { type: 'linear', angle: 155, colors: ['#0f172a', '#1e293b'] },
    primaryTextLayerId: 'ws-heading',
    layers: [
      { id: 'ws-photo', name: 'Workshop Photo', type: 'image', dataUrl: bizCoworkingMeeting, x: 80, y: 80, width: 920, height: 520 },
      { id: 'ws-badge', name: 'Live Event Pill', type: 'shape', shapeType: 'rounded-rect', x: 80, y: 650, width: 280, height: 52, borderRadius: 26, fillColor: '#873bfa', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'ws-badge-t', name: 'Badge Text', type: 'text', text: 'LIVE MASTERCLASS', fontFamily: 'Inter', fontSize: 20, fontWeight: '800', color: '#ffffff', align: 'center', x: 90, y: 664, width: 260, height: 28 },
      { id: 'ws-heading', name: 'Workshop Title', type: 'text', text: 'CREATIVE SYSTEMS & BRANDING', fontFamily: 'Montserrat', fontSize: 66, fontWeight: '900', color: '#ffffff', align: 'left', lineHeight: 1.1, x: 80, y: 740, width: 920, height: 165 },
      { id: 'ws-sub', name: 'Location & Time', type: 'text', text: 'Thursday, Nov 14 • 2:00 PM EST • Studio Hall B', fontFamily: 'Inter', fontSize: 28, fontWeight: '500', color: '#cbd5e1', align: 'left', x: 80, y: 940, width: 920, height: 44 },
    ],
  },
  {
    id: 'flyer-espresso-special',
    name: 'Espresso Happy Hour',
    category: 'Flyer',
    width: 1080,
    height: 1350,
    dpi: 300,
    aspect: '4:5',
    description: 'Coffee shop promo flyer with espresso cup photo & 2-for-1 circle badge',
    background: { type: 'radial', colors: ['#3f2314', '#140a05'] },
    primaryTextLayerId: 'eh-heading',
    layers: [
      { id: 'eh-photo', name: 'Espresso Photo', type: 'image', dataUrl: foodEspressoCup, x: 110, y: 360, width: 860, height: 640 },
      { id: 'eh-heading', name: 'Main Headline', type: 'text', text: 'HAPPY HOUR', fontFamily: 'Montserrat', fontSize: 104, fontWeight: '900', color: '#fef3c7', align: 'center', x: 100, y: 140, width: 880, height: 120 },
      { id: 'eh-badge', name: '2-for-1 Circle', type: 'shape', shapeType: 'circle', x: 120, y: 840, width: 220, height: 220, fillColor: '#f59e0b', strokeColor: '#ffffff', strokeWidth: 5 },
      { id: 'eh-badge-t', name: '2-for-1 Text', type: 'text', text: '2 FOR 1', fontFamily: 'Montserrat', fontSize: 42, fontWeight: '900', color: '#1c0f0a', align: 'center', x: 135, y: 922, width: 190, height: 56 },
      { id: 'eh-sub', name: 'Hours Text', type: 'text', text: 'DAILY 3 PM – 5 PM • ALL ESPRESSO DRINKS', fontFamily: 'Inter', fontSize: 28, fontWeight: '700', color: '#fbbf24', align: 'center', x: 120, y: 1130, width: 840, height: 44 },
    ],
  },

  // =========================================================================
  // 4. SOCIAL MEDIA TEMPLATES (6 Distinct Posts & Stories)
  // =========================================================================
  {
    id: 'explore-world-social',
    name: 'Explore The World',
    category: 'Social Media',
    width: 1080,
    height: 1080,
    dpi: 72,
    aspect: '1:1',
    description: 'Square travel social post with replaceable beach photo, scrim & headline',
    background: { type: 'linear', angle: 180, colors: ['#0c4a6e', '#082f49'] },
    primaryTextLayerId: 'trv-heading',
    layers: [
      { id: 'trv-photo', name: 'Destination Photo', type: 'image', dataUrl: travelSandyShore, x: 0, y: 0, width: 1080, height: 1080 },
      { id: 'trv-scrim', name: 'Header Contrast Overlay', type: 'shape', shapeType: 'rect', x: 0, y: 0, width: 1080, height: 480, fillColor: '#082f49', strokeColor: 'transparent', strokeWidth: 0, opacity: 58 },
      { id: 'trv-bar', name: 'Accent Bar', type: 'shape', shapeType: 'rounded-rect', x: 470, y: 120, width: 140, height: 8, borderRadius: 4, fillColor: '#38bdf8', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'trv-heading', name: 'Main Heading', type: 'text', text: 'Explore\nThe World', fontFamily: 'Poppins', fontSize: 96, fontWeight: '800', color: '#ffffff', align: 'center', lineHeight: 1.05, x: 110, y: 155, width: 860, height: 220 },
      { id: 'trv-sub', name: 'Subtitle', type: 'text', text: 'DISCOVER HIDDEN PARADISE • BOOK NOW', fontFamily: 'Inter', fontSize: 26, fontWeight: '700', color: '#e0f2fe', align: 'center', letterSpacing: 3, x: 140, y: 392, width: 800, height: 44 },
    ],
  },
  {
    id: 'social-minimal-quote',
    name: 'Editorial Quote Card',
    category: 'Social Media',
    width: 1080,
    height: 1080,
    dpi: 72,
    aspect: '1:1',
    description: 'Clean textured quote post with dark glass frame & serif quote typography',
    background: { type: 'linear', angle: 135, colors: ['#1e293b', '#0f172a'] },
    primaryTextLayerId: 'qt-heading',
    layers: [
      { id: 'qt-tex', name: 'Paper Texture', type: 'image', dataUrl: texPastelPaper, x: 0, y: 0, width: 1080, height: 1080, opacity: 25 },
      { id: 'qt-card', name: 'Quote Card Frame', type: 'shape', shapeType: 'rounded-rect', x: 110, y: 160, width: 860, height: 760, borderRadius: 28, fillColor: '#0f172a', strokeColor: '#a855f7', strokeWidth: 4, opacity: 90 },
      { id: 'qt-heading', name: 'Quote Text', type: 'text', text: '“Design is not just what it looks like. Design is how it works.”', fontFamily: 'Playfair Display', fontSize: 64, fontWeight: '700', fontStyle: 'italic', color: '#ffffff', align: 'center', lineHeight: 1.25, x: 170, y: 310, width: 740, height: 320 },
      { id: 'qt-author', name: 'Author Attribution', type: 'text', text: '— DESIGN STUDIO DAILY', fontFamily: 'Inter', fontSize: 24, fontWeight: '700', color: '#c084fc', align: 'center', letterSpacing: 4, x: 200, y: 740, width: 680, height: 40 },
    ],
  },
  {
    id: 'social-ig-story-launch',
    name: 'Product Launch Story (9:16)',
    category: 'Social Media',
    width: 1080,
    height: 1920,
    dpi: 72,
    aspect: '9:16',
    description: 'Vertical Instagram Story with product photo, highlight badge & swipe-up CTA',
    background: { type: 'linear', angle: 160, colors: ['#312e81', '#090d16'] },
    primaryTextLayerId: 'st-heading',
    layers: [
      { id: 'st-photo', name: 'Product Photo', type: 'image', dataUrl: techCameraOptics, x: 90, y: 420, width: 900, height: 760 },
      { id: 'st-badge', name: 'New Drop Badge', type: 'shape', shapeType: 'rounded-rect', x: 350, y: 200, width: 380, height: 60, borderRadius: 30, fillColor: '#873bfa', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'st-badge-t', name: 'Badge Text', type: 'text', text: 'JUST RELEASED', fontFamily: 'Inter', fontSize: 24, fontWeight: '800', color: '#ffffff', align: 'center', letterSpacing: 3, x: 360, y: 216, width: 360, height: 34 },
      { id: 'st-heading', name: 'Product Title', type: 'text', text: 'PRO OPTICS X2', fontFamily: 'Montserrat', fontSize: 88, fontWeight: '900', color: '#ffffff', align: 'center', x: 90, y: 1250, width: 900, height: 110 },
      { id: 'st-cta', name: 'Shop Button', type: 'shape', shapeType: 'rounded-rect', x: 290, y: 1580, width: 500, height: 96, borderRadius: 48, fillColor: '#ffffff', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'st-cta-t', name: 'Shop Label', type: 'text', text: 'SHOP THE DROP ↑', fontFamily: 'Montserrat', fontSize: 30, fontWeight: '900', color: '#1e1b4b', align: 'center', x: 310, y: 1610, width: 460, height: 42 },
    ],
  },
  {
    id: 'social-coffee-mood',
    name: 'Weekend Coffee Post',
    category: 'Social Media',
    width: 1080,
    height: 1080,
    dpi: 72,
    aspect: '1:1',
    description: 'Warm lifestyle coffee post with polaroid border & handwritten caption',
    background: { type: 'linear', angle: 135, colors: ['#451a03', '#1c0f0a'] },
    primaryTextLayerId: 'cm-heading',
    layers: [
      { id: 'cm-card', name: 'Polaroid Frame', type: 'shape', shapeType: 'rounded-rect', x: 110, y: 80, width: 860, height: 920, borderRadius: 20, fillColor: '#fef3c7', strokeColor: '#f59e0b', strokeWidth: 4 },
      { id: 'cm-photo', name: 'Latte Photo', type: 'image', dataUrl: foodCoffeeLatte, x: 150, y: 120, width: 780, height: 660 },
      { id: 'cm-heading', name: 'Caption Title', type: 'text', text: 'Morning Rituals', fontFamily: 'Playfair Display', fontSize: 66, fontWeight: '800', fontStyle: 'italic', color: '#451a03', align: 'center', x: 150, y: 830, width: 780, height: 84 },
    ],
  },
  {
    id: 'social-flash-deal',
    name: 'Flash Deal Square Post',
    category: 'Social Media',
    width: 1080,
    height: 1080,
    dpi: 72,
    aspect: '1:1',
    description: 'Vibrant purple-pink gradient promo post with star badge & 50% OFF callout',
    background: { type: 'linear', angle: 135, colors: ['#6d28d9', '#db2777'] },
    primaryTextLayerId: 'fd-heading',
    layers: [
      { id: 'fd-star', name: 'Star Burst', type: 'shape', shapeType: 'star', x: 240, y: 180, width: 600, height: 600, fillColor: '#fef08a', strokeColor: 'transparent', strokeWidth: 0, opacity: 20 },
      { id: 'fd-heading', name: 'Main Offer', type: 'text', text: 'FLASH\nDEAL', fontFamily: 'Montserrat', fontSize: 156, fontWeight: '900', color: '#ffffff', align: 'center', lineHeight: 0.95, x: 120, y: 240, width: 840, height: 320 },
      { id: 'fd-pill', name: 'Discount Pill', type: 'shape', shapeType: 'rounded-rect', x: 240, y: 640, width: 600, height: 110, borderRadius: 55, fillColor: '#fef08a', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'fd-sub', name: 'Discount Text', type: 'text', text: '50% OFF TODAY ONLY', fontFamily: 'Montserrat', fontSize: 42, fontWeight: '900', color: '#4c1d95', align: 'center', x: 260, y: 672, width: 560, height: 52 },
    ],
  },
  {
    id: 'social-wellness-nature',
    name: 'Wellness & Mindfulness Post',
    category: 'Social Media',
    width: 1080,
    height: 1080,
    dpi: 72,
    aspect: '1:1',
    description: 'Calm alpine lake photo with dark emerald overlay & wellness tip',
    background: { type: 'linear', angle: 180, colors: ['#064e3b', '#022c22'] },
    primaryTextLayerId: 'wn-heading',
    layers: [
      { id: 'wn-photo', name: 'Alpine Lake Photo', type: 'image', dataUrl: natureAlpineLake, x: 0, y: 0, width: 1080, height: 1080 },
      { id: 'wn-card', name: 'Glass Panel', type: 'shape', shapeType: 'rounded-rect', x: 120, y: 660, width: 840, height: 300, borderRadius: 24, fillColor: '#022c22', strokeColor: '#34d399', strokeWidth: 3, opacity: 84 },
      { id: 'wn-heading', name: 'Wellness Heading', type: 'text', text: 'BREATHE & RESET', fontFamily: 'Montserrat', fontSize: 58, fontWeight: '800', color: '#ffffff', align: 'center', letterSpacing: 4, x: 150, y: 720, width: 780, height: 74 },
      { id: 'wn-sub', name: 'Tip Description', type: 'text', text: 'Take 10 minutes outdoors every morning to clear your mind.', fontFamily: 'Inter', fontSize: 28, fontWeight: '500', color: '#a7f3d0', align: 'center', x: 170, y: 815, width: 740, height: 80 },
    ],
  },

  // =========================================================================
  // 5. POSTER TEMPLATES (5 Distinct Posters)
  // =========================================================================
  {
    id: 'mega-sale-poster',
    name: 'Mega Sale Poster',
    category: 'Poster',
    width: 1080,
    height: 1350,
    dpi: 300,
    aspect: '4:5',
    description: 'High-impact retail sale poster with burst star, discount pill & italic headline',
    background: { type: 'linear', angle: 145, colors: ['#991b1b', '#dc2626', '#7f1d1d'] },
    primaryTextLayerId: 'sale-heading',
    layers: [
      { id: 'sale-burst', name: 'Background Burst Star', type: 'shape', shapeType: 'star', x: 190, y: 210, width: 700, height: 700, fillColor: '#fbbf24', strokeColor: 'transparent', strokeWidth: 0, opacity: 18, rotation: 12 },
      { id: 'sale-tag', name: 'Top Tagline', type: 'text', text: 'LIMITED TIME ONLY', fontFamily: 'Montserrat', fontSize: 34, fontWeight: '800', color: '#fef08a', align: 'center', letterSpacing: 6, x: 140, y: 210, width: 800, height: 50 },
      { id: 'sale-heading', name: 'Main Heading – MEGA SALE', type: 'text', text: 'MEGA\nSALE', fontFamily: 'Montserrat', fontSize: 180, fontWeight: '900', fontStyle: 'italic', color: '#ffffff', align: 'center', lineHeight: 0.95, x: 90, y: 310, width: 900, height: 360, rotation: -4 },
      { id: 'sale-pill', name: 'Discount Banner', type: 'shape', shapeType: 'rounded-rect', x: 190, y: 780, width: 700, height: 126, borderRadius: 20, fillColor: '#fef08a', strokeColor: '#ffffff', strokeWidth: 4 },
      { id: 'sale-disc', name: 'Discount Text', type: 'text', text: 'UP TO 60% OFF', fontFamily: 'Montserrat', fontSize: 58, fontWeight: '900', color: '#7f1d1d', align: 'center', letterSpacing: 2, x: 210, y: 810, width: 660, height: 70 },
      { id: 'sale-foot', name: 'Promo Footer', type: 'text', text: 'USE CODE: STUDIO60 • ONLINE & IN-STORE', fontFamily: 'Inter', fontSize: 26, fontWeight: '700', color: '#fecaca', align: 'center', letterSpacing: 3, x: 120, y: 1060, width: 840, height: 44 },
    ],
  },
  {
    id: 'poster-architecture-expo',
    name: 'Architecture Exhibition',
    category: 'Poster',
    width: 1080,
    height: 1350,
    dpi: 300,
    aspect: '4:5',
    description: 'Swiss-style exhibition poster with spiral staircase photo & geometric grid',
    background: { type: 'linear', angle: 180, colors: ['#0f172a', '#1e293b'] },
    primaryTextLayerId: 'ae-heading',
    layers: [
      { id: 'ae-photo', name: 'Spiral Staircase Photo', type: 'image', dataUrl: archSpiralStaircase, x: 80, y: 360, width: 920, height: 720 },
      { id: 'ae-heading', name: 'Exhibition Title', type: 'text', text: 'FORM & SPACE', fontFamily: 'Montserrat', fontSize: 96, fontWeight: '900', color: '#ffffff', align: 'left', x: 80, y: 120, width: 920, height: 112 },
      { id: 'ae-sub', name: 'Gallery Subtitle', type: 'text', text: 'MODERN ARCHITECTURE EXHIBITION • NOV 2026', fontFamily: 'Inter', fontSize: 26, fontWeight: '700', color: '#38bdf8', align: 'left', letterSpacing: 3, x: 80, y: 255, width: 920, height: 40 },
      { id: 'ae-foot', name: 'Museum Address', type: 'text', text: 'CIVIC DESIGN MUSEUM • ADMISSION FREE', fontFamily: 'Inter', fontSize: 24, fontWeight: '600', color: '#cbd5e1', align: 'center', letterSpacing: 4, x: 120, y: 1170, width: 840, height: 38 },
    ],
  },
  {
    id: 'poster-eco-forest',
    name: 'Save Our Forests Poster',
    category: 'Poster',
    width: 1080,
    height: 1350,
    dpi: 300,
    aspect: '4:5',
    description: 'Environmental awareness poster with sunlit redwood photo & green emblem',
    background: { type: 'linear', angle: 180, colors: ['#052e16', '#022c22'] },
    primaryTextLayerId: 'ef-heading',
    layers: [
      { id: 'ef-photo', name: 'Forest Sunbeams Photo', type: 'image', dataUrl: natureForestSunbeams, x: 0, y: 0, width: 1080, height: 1350, opacity: 80 },
      { id: 'ef-scrim', name: 'Bottom Scrim', type: 'shape', shapeType: 'rect', x: 0, y: 760, width: 1080, height: 590, fillColor: '#022c22', strokeColor: 'transparent', strokeWidth: 0, opacity: 78 },
      { id: 'ef-heading', name: 'Campaign Headline', type: 'text', text: 'PROTECT\nTHE WILD', fontFamily: 'Montserrat', fontSize: 122, fontWeight: '900', color: '#ffffff', align: 'left', lineHeight: 0.98, x: 90, y: 810, width: 900, height: 260 },
      { id: 'ef-sub', name: 'Call To Action', type: 'text', text: 'GLOBAL REFORESTATION INITIATIVE • JOIN US', fontFamily: 'Inter', fontSize: 26, fontWeight: '700', color: '#6ee7b7', align: 'left', letterSpacing: 3, x: 90, y: 1130, width: 900, height: 44 },
    ],
  },
  {
    id: 'poster-streetwear-drop',
    name: 'Streetwear Drop Poster',
    category: 'Poster',
    width: 1080,
    height: 1350,
    dpi: 300,
    aspect: '4:5',
    description: 'Urban streetwear poster with masonry texture & bold brutalist block',
    background: { type: 'linear', angle: 135, colors: ['#18181b', '#09090b'] },
    primaryTextLayerId: 'sw-heading',
    layers: [
      { id: 'sw-tex', name: 'Brick Texture', type: 'image', dataUrl: texMasonryBrick, x: 0, y: 0, width: 1080, height: 1350, opacity: 45 },
      { id: 'sw-block', name: 'Yellow Accent Block', type: 'shape', shapeType: 'rect', x: 90, y: 380, width: 900, height: 420, fillColor: '#facc15', strokeColor: '#09090b', strokeWidth: 10 },
      { id: 'sw-heading', name: 'Drop Title', type: 'text', text: 'CAPSULE\n04 DROP', fontFamily: 'Montserrat', fontSize: 130, fontWeight: '900', color: '#09090b', align: 'center', lineHeight: 0.98, x: 110, y: 450, width: 860, height: 280 },
      { id: 'sw-sub', name: 'Release Info', type: 'text', text: 'LIMITED RUN • FRIDAY 10 AM', fontFamily: 'Inter', fontSize: 30, fontWeight: '800', color: '#ffffff', align: 'center', letterSpacing: 5, x: 120, y: 900, width: 840, height: 46 },
    ],
  },
  {
    id: 'poster-cinema-festival',
    name: 'Indie Film Festival',
    category: 'Poster',
    width: 1080,
    height: 1350,
    dpi: 300,
    aspect: '4:5',
    description: 'Classic cinema festival poster with golden spotlight ring & serif title',
    background: { type: 'radial', colors: ['#1e1b4b', '#090d16'] },
    primaryTextLayerId: 'cf-heading',
    layers: [
      { id: 'cf-spot', name: 'Golden Spotlight', type: 'shape', shapeType: 'circle', x: 240, y: 200, width: 600, height: 600, fillColor: '#fbbf24', strokeColor: '#fef08a', strokeWidth: 4, opacity: 22 },
      { id: 'cf-frame', name: 'Cinema Border', type: 'shape', shapeType: 'rect', x: 75, y: 75, width: 930, height: 1200, fillColor: 'transparent', strokeColor: '#fbbf24', strokeWidth: 4 },
      { id: 'cf-heading', name: 'Festival Name', type: 'text', text: 'GOLDEN\nREEL', fontFamily: 'Playfair Display', fontSize: 144, fontWeight: '800', color: '#fef08a', align: 'center', lineHeight: 0.98, x: 120, y: 340, width: 840, height: 300 },
      { id: 'cf-sub', name: 'Festival Dates', type: 'text', text: 'ANNUAL INDEPENDENT FILM FESTIVAL • DEC 12–15', fontFamily: 'Inter', fontSize: 24, fontWeight: '700', color: '#e2e8f0', align: 'center', letterSpacing: 4, x: 120, y: 820, width: 840, height: 44 },
    ],
  },

  // =========================================================================
  // 6. BUSINESS TEMPLATES (5 Distinct Business Layouts)
  // =========================================================================
  {
    id: 'modern-home-business',
    name: 'Modern Home Listing',
    category: 'Business',
    width: 1200,
    height: 900,
    dpi: 72,
    aspect: '4:3',
    description: 'Real estate showcase card with property photo, info panel & editable specs',
    background: { type: 'linear', angle: 160, colors: ['#064e3b', '#022c22'] },
    primaryTextLayerId: 'home-heading',
    layers: [
      { id: 'home-photo', name: 'Property Photo', type: 'image', dataUrl: archMetropolitanGeom, x: 60, y: 60, width: 1080, height: 480 },
      { id: 'home-card', name: 'Details Panel', type: 'shape', shapeType: 'rounded-rect', x: 60, y: 575, width: 1080, height: 265, borderRadius: 20, fillColor: '#065f46', strokeColor: '#34d399', strokeWidth: 3 },
      { id: 'home-heading', name: 'Main Heading', type: 'text', text: 'MODERN HOME FOR SALE', fontFamily: 'Montserrat', fontSize: 58, fontWeight: '900', color: '#ffffff', align: 'left', x: 104, y: 620, width: 980, height: 76 },
      { id: 'home-specs', name: 'Property Specs', type: 'text', text: '4 Beds  •  3 Baths  •  2,600 sq ft  •  Downtown District', fontFamily: 'Inter', fontSize: 28, fontWeight: '600', color: '#a7f3d0', align: 'left', x: 104, y: 724, width: 980, height: 44 },
    ],
  },
  {
    id: 'biz-pitch-deck',
    name: 'Startup Pitch Deck Cover',
    category: 'Business',
    width: 1600,
    height: 900,
    dpi: 72,
    aspect: '16:9',
    description: 'Widescreen investor deck slide with KPI cards & bold company headline',
    background: { type: 'linear', angle: 135, colors: ['#0f172a', '#1e1b4b'] },
    primaryTextLayerId: 'pd-heading',
    layers: [
      { id: 'pd-accent', name: 'Left Purple Bar', type: 'shape', shapeType: 'rect', x: 0, y: 0, width: 24, height: 900, fillColor: '#873bfa', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'pd-heading', name: 'Deck Title', type: 'text', text: 'SERIES A\nINVESTOR DECK', fontFamily: 'Montserrat', fontSize: 88, fontWeight: '900', color: '#ffffff', align: 'left', lineHeight: 1.05, x: 110, y: 170, width: 860, height: 200 },
      { id: 'pd-sub', name: 'Subtitle', type: 'text', text: 'Scaling creative cloud workflows for 2M+ designers worldwide.', fontFamily: 'Inter', fontSize: 30, fontWeight: '500', color: '#cbd5e1', align: 'left', x: 110, y: 400, width: 840, height: 48 },
      { id: 'pd-kpi1', name: 'KPI Card 1', type: 'shape', shapeType: 'rounded-rect', x: 110, y: 540, width: 420, height: 200, borderRadius: 20, fillColor: '#1e1b4b', strokeColor: '#873bfa', strokeWidth: 3 },
      { id: 'pd-kpi1-t', name: 'KPI 1 Value', type: 'text', text: '3.4× YoY\nRevenue Growth', fontFamily: 'Montserrat', fontSize: 40, fontWeight: '800', color: '#c084fc', align: 'center', lineHeight: 1.25, x: 130, y: 590, width: 380, height: 110 },
      { id: 'pd-kpi2', name: 'KPI Card 2', type: 'shape', shapeType: 'rounded-rect', x: 580, y: 540, width: 420, height: 200, borderRadius: 20, fillColor: '#1e1b4b', strokeColor: '#38bdf8', strokeWidth: 3 },
      { id: 'pd-kpi2-t', name: 'KPI 2 Value', type: 'text', text: '94% Net\nRetention Rate', fontFamily: 'Montserrat', fontSize: 40, fontWeight: '800', color: '#38bdf8', align: 'center', lineHeight: 1.25, x: 600, y: 590, width: 380, height: 110 },
    ],
  },
  {
    id: 'biz-annual-report',
    name: 'Annual Report Cover',
    category: 'Business',
    width: 1200,
    height: 1500,
    dpi: 300,
    aspect: '4:5',
    description: 'Corporate report cover with laptop photo, geometric accent & clean title',
    background: { type: 'linear', angle: 165, colors: ['#0f172a', '#020617'] },
    primaryTextLayerId: 'ar-heading',
    layers: [
      { id: 'ar-photo', name: 'Corporate Photo', type: 'image', dataUrl: bizMinimalLaptop, x: 90, y: 540, width: 1020, height: 640 },
      { id: 'ar-tag', name: 'Year Pill', type: 'shape', shapeType: 'rounded-rect', x: 90, y: 120, width: 220, height: 52, borderRadius: 8, fillColor: '#873bfa', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'ar-year', name: 'Year Text', type: 'text', text: 'FY 2026', fontFamily: 'Inter', fontSize: 24, fontWeight: '800', color: '#ffffff', align: 'center', x: 100, y: 134, width: 200, height: 30 },
      { id: 'ar-heading', name: 'Report Title', type: 'text', text: 'ANNUAL GROWTH\n& IMPACT REPORT', fontFamily: 'Montserrat', fontSize: 78, fontWeight: '900', color: '#ffffff', align: 'left', lineHeight: 1.08, x: 90, y: 220, width: 1020, height: 190 },
      { id: 'ar-foot', name: 'Footer Line', type: 'text', text: 'CONFIDENTIAL • GLOBAL OPERATIONS SUMMARY', fontFamily: 'Inter', fontSize: 24, fontWeight: '600', color: '#94a3b8', align: 'left', letterSpacing: 3, x: 90, y: 1290, width: 1020, height: 40 },
    ],
  },
  {
    id: 'biz-proposal',
    name: 'Client Proposal Cover',
    category: 'Business',
    width: 1200,
    height: 1500,
    dpi: 300,
    aspect: '4:5',
    description: 'Agency proposal document with modern desk photo & violet sidebar',
    background: { type: 'linear', angle: 180, colors: ['#1e1b4b', '#0f172a'] },
    primaryTextLayerId: 'cp-heading',
    layers: [
      { id: 'cp-side', name: 'Sidebar Strip', type: 'shape', shapeType: 'rect', x: 0, y: 0, width: 90, height: 1500, fillColor: '#7c3aed', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'cp-photo', name: 'Desk Photo', type: 'image', dataUrl: bizModernDesk, x: 160, y: 140, width: 940, height: 540 },
      { id: 'cp-heading', name: 'Proposal Title', type: 'text', text: 'BRAND STRATEGY\nPROPOSAL', fontFamily: 'Montserrat', fontSize: 82, fontWeight: '900', color: '#ffffff', align: 'left', lineHeight: 1.1, x: 160, y: 780, width: 940, height: 195 },
      { id: 'cp-sub', name: 'Prepared For', type: 'text', text: 'Prepared for Enterprise Partners • Q4 2026', fontFamily: 'Inter', fontSize: 28, fontWeight: '500', color: '#c4b5fd', align: 'left', x: 160, y: 1020, width: 900, height: 44 },
    ],
  },
  {
    id: 'biz-case-study',
    name: 'Agency Case Study Slide',
    category: 'Business',
    width: 1600,
    height: 900,
    dpi: 72,
    aspect: '16:9',
    description: 'Presentation slide showcasing a client case study with photo & metrics',
    background: { type: 'linear', angle: 135, colors: ['#090d16', '#1e293b'] },
    primaryTextLayerId: 'cs-heading',
    layers: [
      { id: 'cs-photo', name: 'Team Meeting Photo', type: 'image', dataUrl: bizCoworkingMeeting, x: 840, y: 90, width: 680, height: 720 },
      { id: 'cs-heading', name: 'Case Study Title', type: 'text', text: 'UX REDESIGN\nCASE STUDY', fontFamily: 'Montserrat', fontSize: 76, fontWeight: '900', color: '#ffffff', align: 'left', lineHeight: 1.08, x: 96, y: 190, width: 680, height: 180 },
      { id: 'cs-sub', name: 'Outcome Summary', type: 'text', text: '+148% conversion lift in 60 days after launch.', fontFamily: 'Inter', fontSize: 30, fontWeight: '600', color: '#38bdf8', align: 'left', x: 96, y: 420, width: 660, height: 80 },
    ],
  },

  // =========================================================================
  // 7. ONE PAGE TEMPLATES (4 Distinct Web Hero Layouts)
  // =========================================================================
  {
    id: 'digital-marketing-onepage',
    name: 'Digital Marketing Hero',
    category: 'One Page',
    width: 1440,
    height: 900,
    dpi: 72,
    aspect: '16:10',
    description: 'Desktop landing hero with workspace photo, glow circle, headline & CTA button',
    background: { type: 'linear', angle: 135, colors: ['#0f172a', '#1e1b4b'] },
    primaryTextLayerId: 'dm-heading',
    layers: [
      { id: 'dm-glow', name: 'Hero Accent Circle', type: 'shape', shapeType: 'circle', x: 860, y: 120, width: 480, height: 480, fillColor: '#7c3aed', strokeColor: 'transparent', strokeWidth: 0, opacity: 28 },
      { id: 'dm-photo', name: 'Workspace Photo', type: 'image', dataUrl: techMinimalDesk, x: 780, y: 190, width: 560, height: 460 },
      { id: 'dm-heading', name: 'Main Heading', type: 'text', text: 'DIGITAL\nMARKETING', fontFamily: 'Montserrat', fontSize: 92, fontWeight: '900', color: '#ffffff', align: 'left', lineHeight: 1.05, x: 96, y: 210, width: 640, height: 210 },
      { id: 'dm-sub', name: 'Subtitle', type: 'text', text: 'Grow Your Business With Creative Campaigns', fontFamily: 'Poppins', fontSize: 30, fontWeight: '500', color: '#38bdf8', align: 'left', x: 96, y: 448, width: 640, height: 48 },
      { id: 'dm-cta', name: 'CTA Button', type: 'shape', shapeType: 'rounded-rect', x: 96, y: 545, width: 280, height: 76, borderRadius: 14, fillColor: '#873bfa', strokeColor: '#c4b5fd', strokeWidth: 2 },
      { id: 'dm-cta-t', name: 'CTA Text', type: 'text', text: 'GET STARTED', fontFamily: 'Inter', fontSize: 24, fontWeight: '800', color: '#ffffff', align: 'center', letterSpacing: 2, x: 112, y: 568, width: 248, height: 36 },
    ],
  },
  {
    id: 'onepage-saas-launch',
    name: 'SaaS Product Hero Page',
    category: 'One Page',
    width: 1440,
    height: 900,
    dpi: 72,
    aspect: '16:10',
    description: 'Dark-mode SaaS hero section with circuit macro backdrop & centered CTA',
    background: { type: 'linear', angle: 160, colors: ['#090d16', '#1e1b4b'] },
    primaryTextLayerId: 'saas-heading',
    layers: [
      { id: 'saas-photo', name: 'Tech Circuit Backdrop', type: 'image', dataUrl: techCircuitMacro, x: 0, y: 0, width: 1440, height: 900, opacity: 32 },
      { id: 'saas-heading', name: 'Hero Headline', type: 'text', text: 'SHIP FASTER WITH AI', fontFamily: 'Montserrat', fontSize: 88, fontWeight: '900', color: '#ffffff', align: 'center', x: 180, y: 270, width: 1080, height: 106 },
      { id: 'saas-sub', name: 'Value Proposition', type: 'text', text: 'Automate your design-to-production workflow in minutes.', fontFamily: 'Inter', fontSize: 32, fontWeight: '500', color: '#cbd5e1', align: 'center', x: 220, y: 410, width: 1000, height: 48 },
      { id: 'saas-cta', name: 'Primary CTA', type: 'shape', shapeType: 'rounded-rect', x: 560, y: 520, width: 320, height: 78, borderRadius: 14, fillColor: '#873bfa', strokeColor: '#d8b4fe', strokeWidth: 2 },
      { id: 'saas-cta-t', name: 'CTA Label', type: 'text', text: 'START FREE TRIAL', fontFamily: 'Inter', fontSize: 24, fontWeight: '800', color: '#ffffff', align: 'center', x: 575, y: 544, width: 290, height: 34 },
    ],
  },
  {
    id: 'onepage-travel-agency',
    name: 'Travel Agency Landing',
    category: 'One Page',
    width: 1440,
    height: 900,
    dpi: 72,
    aspect: '16:10',
    description: 'Full-bleed tropical destination hero with search bar graphic & headline',
    background: { type: 'linear', angle: 180, colors: ['#082f49', '#0f172a'] },
    primaryTextLayerId: 'ta-heading',
    layers: [
      { id: 'ta-photo', name: 'Tropical Palms Photo', type: 'image', dataUrl: travelTropicalPalms, x: 0, y: 0, width: 1440, height: 900, opacity: 82 },
      { id: 'ta-scrim', name: 'Center Scrim', type: 'shape', shapeType: 'rect', x: 0, y: 0, width: 1440, height: 900, fillColor: '#090d16', strokeColor: 'transparent', strokeWidth: 0, opacity: 45 },
      { id: 'ta-heading', name: 'Hero Title', type: 'text', text: 'DISCOVER PARADISE', fontFamily: 'Montserrat', fontSize: 88, fontWeight: '900', color: '#ffffff', align: 'center', letterSpacing: 4, x: 160, y: 280, width: 1120, height: 106 },
      { id: 'ta-bar', name: 'Search Pill', type: 'shape', shapeType: 'rounded-rect', x: 360, y: 450, width: 720, height: 84, borderRadius: 42, fillColor: '#ffffff', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'ta-bar-t', name: 'Search Placeholder', type: 'text', text: 'Where would you like to go next?', fontFamily: 'Inter', fontSize: 26, fontWeight: '600', color: '#475569', align: 'center', x: 390, y: 476, width: 660, height: 38 },
    ],
  },
  {
    id: 'onepage-creative-portfolio',
    name: 'Creative Portfolio Hero',
    category: 'One Page',
    width: 1440,
    height: 900,
    dpi: 72,
    aspect: '16:10',
    description: 'Studio portfolio header with craft photo, warm accent & designer bio',
    background: { type: 'linear', angle: 135, colors: ['#18181b', '#27272a'] },
    primaryTextLayerId: 'cp2-heading',
    layers: [
      { id: 'cp2-photo', name: 'Studio Craft Photo', type: 'image', dataUrl: peopleArtistCraft, x: 80, y: 120, width: 580, height: 660 },
      { id: 'cp2-heading', name: 'Designer Name', type: 'text', text: 'ELENA\nVANCE', fontFamily: 'Playfair Display', fontSize: 98, fontWeight: '800', color: '#ffffff', align: 'left', lineHeight: 0.98, x: 740, y: 220, width: 620, height: 210 },
      { id: 'cp2-sub', name: 'Discipline', type: 'text', text: 'ART DIRECTOR & BRAND DESIGNER', fontFamily: 'Inter', fontSize: 26, fontWeight: '700', color: '#fbbf24', align: 'left', letterSpacing: 4, x: 740, y: 470, width: 620, height: 42 },
      { id: 'cp2-cta', name: 'Portfolio Button', type: 'shape', shapeType: 'rounded-rect', x: 740, y: 560, width: 260, height: 68, borderRadius: 10, fillColor: '#fbbf24', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'cp2-cta-t', name: 'Button Text', type: 'text', text: 'VIEW WORK', fontFamily: 'Inter', fontSize: 22, fontWeight: '800', color: '#18181b', align: 'center', x: 750, y: 580, width: 240, height: 32 },
    ],
  },

  // =========================================================================
  // 8. MORE TEMPLATES (8 Specialized Designs: Card, Invite, Cert, Menu, Thumb)
  // =========================================================================
  {
    id: 'luxury-real-estate-crest',
    name: 'Luxury Real Estate Crest',
    category: 'More',
    subCategory: 'Emblem',
    width: 1000,
    height: 1000,
    dpi: 300,
    aspect: '1:1',
    description: 'Minimal gold crest emblem with geometric shapes & luxury serif typography',
    background: { type: 'radial', colors: ['#1e293b', '#090d16'] },
    primaryTextLayerId: 're-heading',
    layers: [
      { id: 're-frame', name: 'Outer Gold Frame', type: 'shape', shapeType: 'rounded-rect', x: 110, y: 110, width: 780, height: 780, borderRadius: 32, fillColor: 'transparent', strokeColor: '#fbbf24', strokeWidth: 6, opacity: 85 },
      { id: 're-crest', name: 'Crest Star Emblem', type: 'shape', shapeType: 'star', x: 425, y: 200, width: 150, height: 150, fillColor: '#f59e0b', strokeColor: '#fef08a', strokeWidth: 3 },
      { id: 're-div', name: 'Divider Line', type: 'shape', shapeType: 'rounded-rect', x: 260, y: 410, width: 480, height: 6, borderRadius: 3, fillColor: '#fbbf24', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 're-heading', name: 'Main Heading', type: 'text', text: 'REAL ESTATE', fontFamily: 'Playfair Display', fontSize: 78, fontWeight: '800', color: '#ffffff', align: 'center', letterSpacing: 6, x: 140, y: 465, width: 720, height: 98 },
      { id: 're-sub', name: 'Subtitle', type: 'text', text: 'LUXURY PROPERTIES & ARCHITECTURE', fontFamily: 'Inter', fontSize: 22, fontWeight: '700', color: '#fbbf24', align: 'center', letterSpacing: 5, x: 150, y: 590, width: 700, height: 36 },
    ],
  },
  {
    id: 'more-business-card',
    name: 'Executive Business Card',
    category: 'More',
    subCategory: 'Business Card',
    width: 1050,
    height: 600,
    dpi: 300,
    aspect: '7:4',
    description: 'Print-ready 3.5×2" business card with gold monogram & contact info',
    background: { type: 'linear', angle: 135, colors: ['#090d16', '#1e293b'] },
    primaryTextLayerId: 'bc-name',
    layers: [
      { id: 'bc-border', name: 'Gold Card Border', type: 'shape', shapeType: 'rounded-rect', x: 36, y: 36, width: 978, height: 528, borderRadius: 18, fillColor: 'transparent', strokeColor: '#fbbf24', strokeWidth: 3 },
      { id: 'bc-star', name: 'Monogram Emblem', type: 'shape', shapeType: 'star', x: 90, y: 190, width: 120, height: 120, fillColor: '#fbbf24', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'bc-name', name: 'Full Name', type: 'text', text: 'MARCUS VANCE', fontFamily: 'Montserrat', fontSize: 48, fontWeight: '900', color: '#ffffff', align: 'left', letterSpacing: 3, x: 260, y: 175, width: 680, height: 60 },
      { id: 'bc-role', name: 'Job Title', type: 'text', text: 'CREATIVE DIRECTOR', fontFamily: 'Inter', fontSize: 22, fontWeight: '700', color: '#fbbf24', align: 'left', letterSpacing: 4, x: 260, y: 245, width: 680, height: 34 },
      { id: 'bc-contact', name: 'Contact Details', type: 'text', text: 'hello@studio.design  •  +1 (555) 234-8910  •  New York', fontFamily: 'Inter', fontSize: 22, fontWeight: '500', color: '#cbd5e1', align: 'left', x: 260, y: 365, width: 700, height: 36 },
    ],
  },
  {
    id: 'more-wedding-invite',
    name: 'Luxury Gala Invitation',
    category: 'More',
    subCategory: 'Invitation',
    width: 1080,
    height: 1500,
    dpi: 300,
    aspect: '5:7',
    description: 'Formal event invitation with ornamental gold arch & serif typography',
    background: { type: 'radial', colors: ['#1e1b4b', '#090d16'] },
    primaryTextLayerId: 'inv-heading',
    layers: [
      { id: 'inv-frame', name: 'Outer Border', type: 'shape', shapeType: 'rect', x: 80, y: 80, width: 920, height: 1340, fillColor: 'transparent', strokeColor: '#fbbf24', strokeWidth: 5 },
      vecPath('inv-crown', 'Crest Ornament', 420, 180, 240, 140, [{ x: 12, y: 124 }, { x: 0, y: 28 }, { x: 70, y: 74 }, { x: 120, y: 0 }, { x: 170, y: 74 }, { x: 240, y: 28 }, { x: 228, y: 124 }], '#fbbf24', '#fef08a', 4),
      { id: 'inv-top', name: 'Top Note', type: 'text', text: 'YOU ARE CORDIALLY INVITED TO', fontFamily: 'Inter', fontSize: 24, fontWeight: '700', color: '#fde68a', align: 'center', letterSpacing: 5, x: 140, y: 420, width: 800, height: 40 },
      { id: 'inv-heading', name: 'Event Title', type: 'text', text: 'ANNUAL\nAUTUMN GALA', fontFamily: 'Playfair Display', fontSize: 96, fontWeight: '800', color: '#ffffff', align: 'center', lineHeight: 1.08, x: 120, y: 520, width: 840, height: 220 },
      { id: 'inv-date', name: 'Date & Venue', type: 'text', text: 'SATURDAY, OCTOBER 18 • 7:30 PM\nTHE GRAND CONSERVATORY', fontFamily: 'Inter', fontSize: 28, fontWeight: '600', color: '#e2e8f0', align: 'center', lineHeight: 1.45, x: 140, y: 920, width: 800, height: 100 },
    ],
  },
  {
    id: 'more-certificate',
    name: 'Certificate of Excellence',
    category: 'More',
    subCategory: 'Certificate',
    width: 1600,
    height: 1130,
    dpi: 300,
    aspect: '1.41:1',
    description: 'Printable landscape award certificate with double gold frame, seal & signature line',
    background: { type: 'radial', colors: ['#0f172a', '#020617'] },
    primaryTextLayerId: 'cert-recipient',
    layers: [
      { id: 'cert-b1', name: 'Outer Gold Border', type: 'shape', shapeType: 'rect', x: 56, y: 56, width: 1488, height: 1018, fillColor: 'transparent', strokeColor: '#fbbf24', strokeWidth: 8 },
      { id: 'cert-b2', name: 'Inner Border', type: 'shape', shapeType: 'rect', x: 80, y: 80, width: 1440, height: 970, fillColor: 'transparent', strokeColor: '#b45309', strokeWidth: 2 },
      { id: 'cert-title', name: 'Certificate Header', type: 'text', text: 'CERTIFICATE OF EXCELLENCE', fontFamily: 'Playfair Display', fontSize: 64, fontWeight: '800', color: '#fef08a', align: 'center', letterSpacing: 4, x: 160, y: 170, width: 1280, height: 80 },
      { id: 'cert-label', name: 'Presented To Label', type: 'text', text: 'THIS CERTIFICATE IS PROUDLY PRESENTED TO', fontFamily: 'Inter', fontSize: 22, fontWeight: '700', color: '#94a3b8', align: 'center', letterSpacing: 4, x: 240, y: 310, width: 1120, height: 34 },
      { id: 'cert-recipient', name: 'Recipient Name', type: 'text', text: 'Jordan Alexander', fontFamily: 'Playfair Display', fontSize: 96, fontWeight: '700', fontStyle: 'italic', color: '#ffffff', align: 'center', x: 200, y: 400, width: 1200, height: 116 },
      { id: 'cert-line', name: 'Name Divider', type: 'shape', shapeType: 'rounded-rect', x: 420, y: 545, width: 760, height: 4, borderRadius: 2, fillColor: '#fbbf24', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'cert-seal', name: 'Gold Award Seal', type: 'shape', shapeType: 'star', x: 720, y: 760, width: 160, height: 160, fillColor: '#f59e0b', strokeColor: '#fef08a', strokeWidth: 4 },
    ],
  },
  {
    id: 'more-youtube-thumb',
    name: 'Viral YouTube Thumbnail',
    category: 'More',
    subCategory: 'YouTube Thumbnail',
    width: 1280,
    height: 720,
    dpi: 72,
    aspect: '16:9',
    description: 'High-CTR 1280×720 thumbnail with split backdrop, yellow badge & bold title',
    background: { type: 'linear', angle: 120, colors: ['#4c1d95', '#0f172a'] },
    primaryTextLayerId: 'th-heading',
    layers: [
      { id: 'th-photo', name: 'Subject Photo', type: 'image', dataUrl: peopleDesignerStudio, x: 660, y: 0, width: 620, height: 720 },
      { id: 'th-pill', name: 'Highlight Badge', type: 'shape', shapeType: 'rounded-rect', x: 64, y: 120, width: 320, height: 64, borderRadius: 12, fillColor: '#facc15', strokeColor: '#09090b', strokeWidth: 4, rotation: -3 },
      { id: 'th-pill-t', name: 'Badge Label', type: 'text', text: 'PRO SECRETS', fontFamily: 'Montserrat', fontSize: 30, fontWeight: '900', color: '#09090b', align: 'center', x: 74, y: 135, width: 300, height: 38, rotation: -3 },
      { id: 'th-heading', name: 'Thumbnail Headline', type: 'text', text: 'DESIGN\n10× FASTER', fontFamily: 'Montserrat', fontSize: 102, fontWeight: '900', color: '#ffffff', align: 'left', lineHeight: 1.0, x: 64, y: 240, width: 640, height: 220 },
    ],
  },
  {
    id: 'more-restaurant-menu',
    name: 'Bistro Restaurant Menu',
    category: 'More',
    subCategory: 'Restaurant Menu',
    width: 1080,
    height: 1500,
    dpi: 300,
    aspect: '5:7',
    description: 'Editable cafe & bistro menu layout with header emblem, dishes & prices',
    background: { type: 'linear', angle: 180, colors: ['#1c1917', '#0c0a09'] },
    primaryTextLayerId: 'mn-heading',
    layers: [
      { id: 'mn-frame', name: 'Menu Gold Frame', type: 'shape', shapeType: 'rect', x: 68, y: 68, width: 944, height: 1364, fillColor: 'transparent', strokeColor: '#d97706', strokeWidth: 4 },
      { id: 'mn-heading', name: 'Menu Title', type: 'text', text: 'BISTRO MENU', fontFamily: 'Playfair Display', fontSize: 82, fontWeight: '800', color: '#fef3c7', align: 'center', letterSpacing: 4, x: 120, y: 140, width: 840, height: 96 },
      { id: 'mn-div', name: 'Header Divider', type: 'shape', shapeType: 'rounded-rect', x: 340, y: 265, width: 400, height: 4, borderRadius: 2, fillColor: '#f59e0b', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'mn-items', name: 'Menu Dishes', type: 'text', text: 'TRUFFLE BRIOCHE BURGER .......... $18\nARTISAN WOOD-FIRED PIZZA ...... $22\nROASTED GARLIC PASTA .............. $19\nCARAMELIZED ESPRESSO TART ..... $11', fontFamily: 'Inter', fontSize: 32, fontWeight: '600', color: '#f5f5f4', align: 'center', lineHeight: 2.1, x: 120, y: 390, width: 840, height: 520 },
    ],
  },
  {
    id: 'more-product-promo',
    name: 'Product Promo Ad Card',
    category: 'More',
    subCategory: 'Advertisement',
    width: 1080,
    height: 1080,
    dpi: 72,
    aspect: '1:1',
    description: 'Clean e-commerce product advertisement with photo, price tag & shop button',
    background: { type: 'linear', angle: 145, colors: ['#0f172a', '#1e1b4b'] },
    primaryTextLayerId: 'pa-heading',
    layers: [
      { id: 'pa-photo', name: 'Product Photo', type: 'image', dataUrl: techCameraOptics, x: 140, y: 120, width: 800, height: 520 },
      { id: 'pa-price', name: 'Price Badge', type: 'shape', shapeType: 'circle', x: 780, y: 90, width: 190, height: 190, fillColor: '#873bfa', strokeColor: '#ffffff', strokeWidth: 4 },
      { id: 'pa-price-t', name: 'Price Text', type: 'text', text: '$299', fontFamily: 'Montserrat', fontSize: 52, fontWeight: '900', color: '#ffffff', align: 'center', x: 790, y: 155, width: 170, height: 64 },
      { id: 'pa-heading', name: 'Product Headline', type: 'text', text: 'STUDIO LENS PRO', fontFamily: 'Montserrat', fontSize: 64, fontWeight: '900', color: '#ffffff', align: 'center', x: 100, y: 690, width: 880, height: 80 },
      { id: 'pa-cta', name: 'Order Button', type: 'shape', shapeType: 'rounded-rect', x: 340, y: 820, width: 400, height: 84, borderRadius: 42, fillColor: '#f59e0b', strokeColor: 'transparent', strokeWidth: 0 },
      { id: 'pa-cta-t', name: 'Order Label', type: 'text', text: 'BUY NOW', fontFamily: 'Montserrat', fontSize: 30, fontWeight: '900', color: '#0f172a', align: 'center', x: 360, y: 845, width: 360, height: 40 },
    ],
  },
  {
    id: 'more-event-badge',
    name: 'VIP Event Pass Graphic',
    category: 'More',
    subCategory: 'Event Graphics',
    width: 1000,
    height: 1400,
    dpi: 300,
    aspect: '5:7',
    description: 'Printable VIP conference badge with lanyard cutout, neon border & attendee name',
    background: { type: 'linear', angle: 165, colors: ['#2e1065', '#090d16'] },
    primaryTextLayerId: 'vip-name',
    layers: [
      { id: 'vip-slot', name: 'Lanyard Slot', type: 'shape', shapeType: 'rounded-rect', x: 400, y: 70, width: 200, height: 28, borderRadius: 14, fillColor: '#090d16', strokeColor: '#a855f7', strokeWidth: 3 },
      { id: 'vip-tag', name: 'VIP Pill', type: 'shape', shapeType: 'rounded-rect', x: 310, y: 210, width: 380, height: 84, borderRadius: 18, fillColor: '#d946ef', strokeColor: '#ffffff', strokeWidth: 3 },
      { id: 'vip-tag-t', name: 'VIP Label', type: 'text', text: 'VIP ALL-ACCESS', fontFamily: 'Montserrat', fontSize: 34, fontWeight: '900', color: '#ffffff', align: 'center', x: 320, y: 234, width: 360, height: 42 },
      { id: 'vip-name', name: 'Attendee Name', type: 'text', text: 'ALEXANDER\nCHEN', fontFamily: 'Montserrat', fontSize: 82, fontWeight: '900', color: '#ffffff', align: 'center', lineHeight: 1.08, x: 100, y: 520, width: 800, height: 190 },
      { id: 'vip-role', name: 'Company / Role', type: 'text', text: 'KEYNOTE SPEAKER • MAIN STAGE', fontFamily: 'Inter', fontSize: 26, fontWeight: '700', color: '#38bdf8', align: 'center', letterSpacing: 4, x: 120, y: 780, width: 760, height: 42 },
    ],
  },
];

/**
 * Renders a template's background definition onto an HTMLCanvasElement and returns a PNG dataUrl.
 */
export function renderTemplateBackgroundToCanvas(template) {
  const w = Math.max(100, Number(template?.width) || 1000);
  const h = Math.max(100, Number(template?.height) || 1000);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { canvas, dataUrl: '' };

  const bg = template?.background;
  if (bg?.type === 'radial' && Array.isArray(bg.colors) && bg.colors.length >= 2) {
    const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.05, w / 2, h / 2, Math.max(w, h) * 0.72);
    bg.colors.forEach((c, idx) => grad.addColorStop(idx / Math.max(1, bg.colors.length - 1), c));
    ctx.fillStyle = grad;
  } else if (bg?.type === 'linear' && Array.isArray(bg.colors) && bg.colors.length >= 2) {
    const rad = ((bg.angle ?? 135) * Math.PI) / 180;
    const cx = w / 2;
    const cy = h / 2;
    const len = Math.max(w, h) * 0.65;
    const grad = ctx.createLinearGradient(
      cx - Math.cos(rad) * len,
      cy - Math.sin(rad) * len,
      cx + Math.cos(rad) * len,
      cy + Math.sin(rad) * len
    );
    bg.colors.forEach((c, idx) => grad.addColorStop(idx / Math.max(1, bg.colors.length - 1), c));
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = bg?.color || '#0f172a';
  }
  ctx.fillRect(0, 0, w, h);

  return {
    canvas,
    dataUrl: canvas.toDataURL('image/png'),
  };
}
