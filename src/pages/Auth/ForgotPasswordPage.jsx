import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';

import { useAuth } from '@/auth/AuthContext';
import { ROUTES } from '@/routes/paths';

import styles from './AuthPages.module.css';

export function ForgotPasswordPage() {
  const { isFirebaseConfigured, sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      await sendPasswordReset(email);
      setSuccessMsg(
        `If an account exists for ${email.trim()}, a password reset link has been sent.`
      );
    } catch (err) {
      setError(err.message || 'Could not send password reset email.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.authPage} data-testid="forgot-password-page">
      <div className={styles.authCard}>
        <div className={styles.brandHeader}>
          <div className={styles.brandBadge}>Photoshop Studio</div>
          <h1 className={styles.title}>Reset your password</h1>
          <p className={styles.subtitle}>
            Enter your account email and we will send you a password reset link.
          </p>
        </div>

        {!isFirebaseConfigured && (
          <div className={styles.noticeBanner}>
            Firebase Web SDK is not configured in <code>.env.local</code> yet.
          </div>
        )}

        {error && (
          <div className={styles.errorBanner} role="alert" data-testid="auth-error">
            {error}
          </div>
        )}

        {successMsg && (
          <div className={styles.successBanner} role="status" data-testid="reset-success">
            {successMsg}
          </div>
        )}

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="reset-email">
              Email address
            </label>
            <input
              id="reset-email"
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

          <button
            type="submit"
            className={styles.primaryBtn}
            disabled={isSubmitting || !isFirebaseConfigured}
            data-testid="btn-reset-submit"
          >
            <Mail size={16} />
            <span>{isSubmitting ? 'Sending...' : 'Send Reset Link'}</span>
          </button>
        </form>

        <div className={styles.footerLinks}>
          <Link to={ROUTES.login} className={styles.link}>
            Back to Sign In
          </Link>
          <Link to={ROUTES.home} className={styles.link}>
            Return to Photoshop Studio
          </Link>
        </div>
      </div>
    </div>
  );
}

export default ForgotPasswordPage;
