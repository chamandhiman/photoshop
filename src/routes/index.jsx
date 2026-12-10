import { createBrowserRouter } from 'react-router-dom';

import { ROLES } from '@/auth/roles';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import AppLayout from '@/components/layout/AppLayout';
import RouteError from '@/components/layout/RouteError';
import AdminLayout from '@/pages/Admin/AdminLayout';
import AdminOverviewPage from '@/pages/Admin/AdminOverviewPage';
import AdminTemplatesPage from '@/pages/Admin/AdminTemplatesPage';
import AdminNewTemplatePage from '@/pages/Admin/AdminNewTemplatePage';
import AdminCategoriesPage from '@/pages/Admin/AdminCategoriesPage';
import AdminAnalyticsPage from '@/pages/Admin/AdminAnalyticsPage';
import ForgotPasswordPage from '@/pages/Auth/ForgotPasswordPage';
import LoginPage from '@/pages/Auth/LoginPage';
import RegisterPage from '@/pages/Auth/RegisterPage';
import UserDashboardPage from '@/pages/Dashboard/UserDashboardPage';
import EditImagePage from '@/pages/EditImagePage';
import NotFoundPage from '@/pages/NotFoundPage';

import { ROUTES } from './paths';

/**
 * Application route tree.
 *
 * Root `/` renders the standalone Photoshop Studio editor directly (accessible to guests & users).
 */
export const router = createBrowserRouter([
  {
    path: ROUTES.home,
    element: <AppLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <EditImagePage /> },
      { path: ROUTES.login, element: <LoginPage /> },
      { path: ROUTES.register, element: <RegisterPage /> },
      { path: ROUTES.forgotPassword, element: <ForgotPasswordPage /> },
      {
        path: ROUTES.dashboard,
        element: (
          <ProtectedRoute requiredRole={ROLES.USER}>
            <UserDashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: ROUTES.admin,
        element: (
          <ProtectedRoute requiredRole={ROLES.ADMIN}>
            <AdminLayout />
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <AdminOverviewPage /> },
          { path: ROUTES.adminTemplates, element: <AdminTemplatesPage /> },
          { path: ROUTES.adminTemplatesNew, element: <AdminNewTemplatePage /> },
          { path: ROUTES.adminCategories, element: <AdminCategoriesPage /> },
          { path: ROUTES.adminAnalytics, element: <AdminAnalyticsPage /> },
        ],
      },
      { path: ROUTES.notFound, element: <NotFoundPage /> },
    ],
  },
]);

export default router;
