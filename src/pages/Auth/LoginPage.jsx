import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';

import { useAuth } from '@/auth/AuthContext';
import { ROUTES } from '@/routes/paths';

import styles from './AuthPages.module.css';

export function LoginPage() {
  const {
    isAuthenticated,
    isAuthLoading,
    isFirebaseConfigured,
    oauthRedirectError,
    loginWithEmail,
    loginWithGoogle,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || ROUTES.home;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthLoading) {
    if (import.meta.env?.DEV) {
      console.info(`[LoginPage ${new Date().toISOString()}] Waiting: isAuthLoading=true`);
    }
    return (
      <div className={styles.authPage} data-testid="auth-loading-screen">
        <div className={styles.authCard}>
          <div className={styles.brandHeader}>
            <div className={styles.brandBadge}>Photoshop Studio</div>
            <h1 className={styles.title}>Checking session</h1>
            <p className={styles.subtitle}>Restoring authentication state...</p>
          </div>
        </div>
      </div>
    );
  }

  if (isAuthenticated && !isSubmitting && !error) {
    if (import.meta.env?.DEV) {
      console.info(`[LoginPage ${new Date().toISOString()}] Redirecting authenticated user ->`, redirectTo);
    }
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await loginWithEmail(email, password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setIsSubmitting(true);
    let redirected = false;
    try {
      const result = await loginWithGoogle();
      redirected = Boolean(result?.redirected);
      if (!redirected) {
        navigate(redirectTo, { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Google sign in failed.');
    } finally {
      if (!redirected) {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <div className={styles.authPage} data-testid="login-page">
      <div className={styles.authCard}>
        <div className={styles.brandHeader}>
          <div className={styles.brandBadge}>Photoshop Studio</div>
          <h1 className={styles.title}>Sign in to your account</h1>
          <p className={styles.subtitle}>
            Access your saved projects, account profile, and studio workspace.
          </p>
        </div>

        {!isFirebaseConfigured && (
          <div className={styles.noticeBanner} data-testid="firebase-config-notice">
            Firebase Web SDK is not configured in <code>.env.local</code> yet. Add your{' '}
            <code>VITE_FIREBASE_*</code> variables to enable sign-in.
          </div>
        )}

        {(error || oauthRedirectError) && (
          <div className={styles.errorBanner} role="alert" data-testid="auth-error">
            {error || oauthRedirectError}
          </div>
        )}

        <button
          type="button"
          className={styles.googleBtn}
          onClick={handleGoogleSignIn}
          disabled={isSubmitting || !isFirebaseConfigured}
          data-testid="btn-google-signin"
        >
          <span>Continue with Google</span>
        </button>

        <div className={styles.divider}>or sign in with email</div>

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="login-email">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              className={styles.input}
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              disabled={isSubmitting}
              required
            />
          </div>

          <div className={styles.field}>
            <div className={styles.labelRow}>
              <label className={styles.label} htmlFor="login-password">
                Password
              </label>
              <Link to={ROUTES.forgotPassword} className={styles.link}>
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              className={styles.input}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              disabled={isSubmitting}
              required
            />
          </div>

          <button
            type="submit"
            className={styles.primaryBtn}
            disabled={isSubmitting || !isFirebaseConfigured}
            data-testid="btn-login-submit"
          >
            <LogIn size={16} />
            <span>{isSubmitting ? 'Signing in...' : 'Sign In'}</span>
          </button>
        </form>

        <div className={styles.footerLinks}>
          <span>
            Don&apos;t have an account?{' '}
            <Link to={ROUTES.register} className={styles.link}>
              Create account
            </Link>
          </span>
          <Link to={ROUTES.home} className={styles.link}>
            Continue as guest in Editor
          </Link>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
