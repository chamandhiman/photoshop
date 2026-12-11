/**
 * Static product metadata.
 * Brand: Photoshop Studio by WebToolOcean.
 */

import { env } from './env';

export const site = {
  name: 'Photoshop Studio',
  shortName: 'PhotoshopStudio',
  brand: 'WebToolOcean',
  subtitle: 'By WebToolOcean',
  tagline: 'Online Photo & Image Studio',
  description:
    'Professional browser-based Photoshop Studio. Edit photos, work with layers, masks, typography, vector paths, shapes, filters, and PSD files — fast, private, and 100% free.',
  url: env.siteUrl || 'https://photoshop.webtoolocean.com',
  supportEmail: env.supportEmail || '',
  legalJurisdiction: env.legalJurisdiction || '',
  locale: 'en',
  themeColor: '#7C3AED',
};

export default site;
