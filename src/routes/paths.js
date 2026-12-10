/**
 * Route path constants.
 *
 * Every `<Link to>` / `navigate()` call should reference a value from here so a
 * URL change is a one-line edit instead of a project-wide find-and-replace.
 */

export const ROUTES = {
  home: '/',
  dashboard: '/dashboard',
  login: '/login',
  register: '/register',
  forgotPassword: '/forgot-password',
  admin: '/admin',
  adminTemplates: '/admin/templates',
  adminTemplatesNew: '/admin/templates/new',
  adminCategories: '/admin/categories',
  adminAnalytics: '/admin/analytics',
  notFound: '*',
};

export default ROUTES;
