import { RouterProvider } from 'react-router-dom';

import { AuthProvider } from '@/auth/AuthContext';
import { router } from '@/routes';

/**
 * Root component.
 *
 * Kept intentionally thin: wraps global AuthProvider and mounts the router.
 */
function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}

export default App;
