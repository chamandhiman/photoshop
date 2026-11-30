import { createBrowserRouter } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import RouteError from '@/components/layout/RouteError';
import EditImagePage from '@/pages/EditImagePage';
import NotFoundPage from '@/pages/NotFoundPage';

import { ROUTES } from './paths';

/**
 * Application route tree.
 *
 * Root `/` renders the standalone Photoshop Studio editor directly.
 */
export const router = createBrowserRouter([
  {
    path: ROUTES.home,
    element: <AppLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <EditImagePage /> },
      { path: ROUTES.notFound, element: <NotFoundPage /> },
    ],
  },
]);

export default router;
