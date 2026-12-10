import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';

import { useAuth } from '@/auth/AuthContext';
import { ROUTES } from '@/routes/paths';

import styles from './AuthPages.module.css';

export function RegisterPage() {
  const {
    isAuthenticated,
    isAuthLoading,
    isFirebaseConfigured,
    oauthRedirectError,
    registerWithEmail,
    loginWithGoogle,
  } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthLoading) {
    if (import.meta.env?.DEV) {
      console.info(`[RegisterPage ${new Date().toISOString()}] Waiting: isAuthLoading=true`);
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
      console.info(`[RegisterPage ${new Date().toISOString()}] Redirecting authenticated user ->`, ROUTES.home);
    }
    return <Navigate to={ROUTES.home} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!displayName.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      await registerWithEmail({ email, password, displayName });
      navigate(ROUTES.home, { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setError('');
    setIsSubmitting(true);
    let redirected = false;
    try {
      const result = await loginWithGoogle();
      redirected = Boolean(result?.redirected);
      if (!redirected) {
        navigate(ROUTES.home, { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Google sign up failed.');
    } finally {
      if (!redirected) {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <div className={styles.authPage} data-testid="register-page">
      <div className={styles.authCard}>
        <div className={styles.brandHeader}>
          <div className={styles.brandBadge}>Photoshop Studio</div>
          <h1 className={styles.title}>Create your account</h1>
          <p className={styles.subtitle}>
            Sign up for a free Photoshop Studio user account.
          </p>
        </div>

        {!isFirebaseConfigured && (
          <div className={styles.noticeBanner} data-testid="firebase-config-notice">
            Firebase Web SDK is not configured in <code>.env.local</code> yet. Add your{' '}
            <code>VITE_FIREBASE_*</code> variables to enable registration.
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
          onClick={handleGoogleSignUp}
          disabled={isSubmitting || !isFirebaseConfigured}
          data-testid="btn-google-signup"
        >
          <span>Continue with Google</span>
        </button>

        <div className={styles.divider}>or register with email</div>

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="reg-name">
              Display name
            </label>
            <input
              id="reg-name"
              type="text"
              className={styles.input}
              placeholder="Jane Doe"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              autoComplete="name"
              disabled={isSubmitting}
              required
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="reg-email">
              Email address
            </label>
            <input
              id="reg-email"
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
            <label className={styles.label} htmlFor="reg-password">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              className={styles.input}
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              disabled={isSubmitting}
              required
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="reg-confirm">
              Confirm password
            </label>
            <input
              id="reg-confirm"
              type="password"
              className={styles.input}
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              disabled={isSubmitting}
              required
            />
          </div>

          <button
            type="submit"
            className={styles.primaryBtn}
            disabled={isSubmitting || !isFirebaseConfigured}
            data-testid="btn-register-submit"
          >
            <UserPlus size={16} />
            <span>{isSubmitting ? 'Creating account...' : 'Create Account'}</span>
          </button>
        </form>

        <div className={styles.footerLinks}>
          <span>
            Already have an account?{' '}
            <Link to={ROUTES.login} className={styles.link}>
              Sign in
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

export default RegisterPage;
