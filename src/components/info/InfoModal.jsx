import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Cookie,
  FileText,
  Info,
  Mail,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';

import { site } from '@/config/site';
import {
  getAnalyticsConsent,
  setAnalyticsConsent,
  subscribeAnalyticsConsent,
} from '@/utils/firstPartyAnalytics';
import {
  INFO_FOOTER_LINKS,
  INFO_LAST_UPDATED,
  INFO_PAGE_IDS,
  getInfoPagesContent,
} from './infoPagesContent';
import styles from './InfoModal.module.css';

const PAGE_ICONS = {
  [INFO_PAGE_IDS.ABOUT]: Info,
  [INFO_PAGE_IDS.PRIVACY]: ShieldCheck,
  [INFO_PAGE_IDS.TERMS]: FileText,
  [INFO_PAGE_IDS.COOKIES]: Cookie,
  [INFO_PAGE_IDS.DISCLAIMER]: AlertTriangle,
  [INFO_PAGE_IDS.CONTACT]: Mail,
  [INFO_PAGE_IDS.PREFERENCES]: SlidersHorizontal,
};

export function InfoModal({ activePage, onSelectPage, onClose }) {
  const bodyRef = useRef(null);
  const closeBtnRef = useRef(null);
  const [consent, setConsent] = useState(() => getAnalyticsConsent());

  useEffect(() => {
    setConsent(getAnalyticsConsent());
    return subscribeAnalyticsConsent(setConsent);
  }, []);

  // Lock background scroll & handle Escape key while modal is open
  useEffect(() => {
    if (!activePage) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    closeBtnRef.current?.focus();

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activePage, onClose]);

  // Reset scroll position when switching between info pages
  useEffect(() => {
    if (activePage && bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [activePage]);

  if (!activePage) return null;

  const pages = getInfoPagesContent(site);
  const pageData = pages[activePage] || pages[INFO_PAGE_IDS.ABOUT];
  const Icon = PAGE_ICONS[activePage] || Info;

  const consentLabel =
    consent === 'granted'
      ? 'Granted (Anonymous analytics active)'
      : consent === 'denied'
        ? 'Declined (Analytics disabled)'
        : 'Not set (Analytics disabled until you choose)';

  const modalContent = (
    <div
      className={styles.backdrop}
      onClick={() => onClose?.()}
      role="presentation"
      data-testid="info-modal-backdrop"
    >
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="info-modal-title"
        onClick={(e) => e.stopPropagation()}
        data-testid={`info-modal-${activePage}`}
      >
        {/* Sticky Header */}
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <div className={styles.iconBadge} aria-hidden="true">
              <Icon size={17} strokeWidth={2} />
            </div>
            <div className={styles.headerTitles}>
              <h1 id="info-modal-title" className={styles.title}>
                {pageData.title}
              </h1>
              <p className={styles.subtitle}>
                {pageData.subtitle} · Last updated {INFO_LAST_UPDATED}
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className={styles.closeBtn}
            onClick={() => onClose?.()}
            aria-label="Close modal"
            data-testid="info-modal-close"
          >
            <X size={18} />
          </button>
        </header>

        {/* Independently Scrollable Body */}
        <div ref={bodyRef} className={styles.body} data-testid="info-modal-body">
          {activePage === INFO_PAGE_IDS.PREFERENCES ? (
            <div className={styles.preferencesBox} data-testid="privacy-preferences-panel">
              <div className={styles.statusRow}>
                <span className={styles.statusLabel}>Current analytics status</span>
                <span
                  className={`${styles.statusBadge} ${
                    consent === 'granted'
                      ? styles.statusGranted
                      : consent === 'denied'
                        ? styles.statusDenied
                        : styles.statusUnset
                  }`}
                  data-testid="privacy-preferences-status"
                >
                  {consentLabel}
                </span>
              </div>

              <p className={styles.paragraph}>
                Photoshop Studio uses privacy-first usage analytics only when you explicitly grant
                consent. We never store raw IP addresses, uploaded images, or document content.
              </p>
              <p className={styles.paragraph}>
                Withdrawing consent immediately stops analytics tracking and removes your pseudonymous
                visitor and session identifiers from browser storage.
              </p>

              <div className={styles.preferenceActions}>
                <button
                  type="button"
                  className={styles.declineBtn}
                  onClick={() => setAnalyticsConsent('denied')}
                  data-testid="preferences-decline-btn"
                >
                  Decline
                </button>
                <button
                  type="button"
                  className={styles.acceptBtn}
                  onClick={() => setAnalyticsConsent('granted')}
                  data-testid="preferences-accept-btn"
                >
                  Accept analytics
                </button>
              </div>
            </div>
          ) : (
            <div className={styles.sections}>
              {pageData.sections.map((section, idx) => (
                <section key={section.heading} className={styles.section}>
                  {idx > 0 && <div className={styles.divider} aria-hidden="true" />}
                  <h2 className={styles.sectionHeading}>{section.heading}</h2>
                  {section.paragraphs?.map((p, pIdx) => (
                    <p key={pIdx} className={styles.paragraph}>
                      {p}
                    </p>
                  ))}
                  {section.list && (
                    <ul className={styles.list}>
                      {section.list.map((item, lIdx) => (
                        <li key={lIdx} className={styles.listItem}>
                          {item}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}

              {activePage === INFO_PAGE_IDS.CONTACT && (
                <div className={styles.contactCard}>
                  <span className={styles.contactLabel}>Support Email</span>
                  {site.supportEmail ? (
                    <a
                      href={`mailto:${site.supportEmail}`}
                      className={styles.contactLink}
                      data-testid="contact-support-link"
                    >
                      {site.supportEmail}
                    </a>
                  ) : (
                    <span className={styles.contactPlaceholder} data-testid="contact-support-unconfigured">
                      Not configured (set VITE_SUPPORT_EMAIL)
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Subtle Modal Footer */}
        <footer className={styles.footer} aria-label="Legal and informational links">
          <nav className={styles.footerNav}>
            {INFO_FOOTER_LINKS.map((link, idx) => (
              <span key={link.id} className={styles.footerLinkWrap}>
                {idx > 0 && <span className={styles.footerSep} aria-hidden="true">|</span>}
                <button
                  type="button"
                  className={`${styles.footerLink} ${
                    activePage === link.id ? styles.footerLinkActive : ''
                  }`}
                  onClick={() => onSelectPage?.(link.id)}
                  data-testid={`info-footer-link-${link.id}`}
                >
                  {link.label}
                </button>
              </span>
            ))}
          </nav>
        </footer>
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
}

export default InfoModal;
