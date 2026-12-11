import { site } from '@/config/site';

export const INFO_LAST_UPDATED = 'December 11, 2026';

export const INFO_PAGE_IDS = {
  ABOUT: 'about',
  PRIVACY: 'privacy',
  TERMS: 'terms',
  COOKIES: 'cookies',
  DISCLAIMER: 'disclaimer',
  CONTACT: 'contact',
  PREFERENCES: 'preferences',
};

export const INFO_MENU_ITEMS = [
  { id: INFO_PAGE_IDS.ABOUT, label: 'About Photoshop Studio', icon: 'info' },
  { id: INFO_PAGE_IDS.PRIVACY, label: 'Privacy Policy', icon: 'shield' },
  { id: INFO_PAGE_IDS.TERMS, label: 'Terms of Service', icon: 'file' },
  { id: INFO_PAGE_IDS.COOKIES, label: 'Cookie Policy', icon: 'cookie' },
  { id: INFO_PAGE_IDS.DISCLAIMER, label: 'Disclaimer', icon: 'alert' },
  { id: INFO_PAGE_IDS.CONTACT, label: 'Contact Us', icon: 'mail' },
  { id: INFO_PAGE_IDS.PREFERENCES, label: 'Privacy Preferences', icon: 'sliders', dividerBefore: true },
];

export const INFO_FOOTER_LINKS = [
  { id: INFO_PAGE_IDS.ABOUT, label: 'About' },
  { id: INFO_PAGE_IDS.PRIVACY, label: 'Privacy' },
  { id: INFO_PAGE_IDS.TERMS, label: 'Terms' },
  { id: INFO_PAGE_IDS.COOKIES, label: 'Cookies' },
  { id: INFO_PAGE_IDS.DISCLAIMER, label: 'Disclaimer' },
  { id: INFO_PAGE_IDS.CONTACT, label: 'Contact' },
];

export function getInfoPagesContent(config = site) {
  const supportEmail = config?.supportEmail || '';
  const legalJurisdiction = config?.legalJurisdiction || '';
  const contactText = supportEmail
    ? `You can reach our support team at ${supportEmail}.`
    : 'Support contact email is not yet configured in this environment (set VITE_SUPPORT_EMAIL to publish your official support address).';

  return {
    [INFO_PAGE_IDS.ABOUT]: {
      title: 'About Photoshop Studio',
      subtitle: 'Browser-based photo editing, layered design, and creative templates.',
      sections: [
        {
          heading: 'What Photoshop Studio Is',
          paragraphs: [
            'Photoshop Studio is a browser-based image editing and graphic design application built by WebToolOcean. It runs directly in modern web browsers without requiring desktop software installation.',
          ],
        },
        {
          heading: 'Core Editing Capabilities',
          list: [
            'Multi-layer editing with visibility, opacity, blend modes, groups, layer styles, layer masks, and clipping masks (including text clipping masks).',
            'Rich typography tools with horizontal, vertical, warped, and path/shape text, plus Google Fonts support.',
            'Vector shapes, pen/path tools, selection tools (marquee, lasso, magic wand), brush, eraser, fill, and gradient tools.',
            'Non-destructive adjustments, filters (blur, sharpen, noise, stylize), crop, perspective crop, and transform controls.',
            'Client-side AI-assisted tools such as background removal and inpainting where supported models are loaded in your browser.',
          ],
        },
        {
          heading: 'Editable Projects, Layers & Templates',
          paragraphs: [
            'Photoshop Studio preserves native editable project documents with full layer hierarchies, text, shapes, and image assets. You can start from blank canvases, import/export PSD, PNG, JPEG, WebP, or SVG files, customize built-in or published templates, and optionally save cloud projects when signed in.',
          ],
        },
        {
          heading: 'Our Goal',
          paragraphs: [
            'Our goal is to make capable, layer-based creative tools accessible to anyone with a web browser—combining fast local canvas performance with optional cloud convenience.',
          ],
        },
        {
          heading: 'Independence Notice',
          paragraphs: [
            'Photoshop Studio is an independent web application developed by WebToolOcean. It is not affiliated with, sponsored by, or endorsed by Adobe Inc. or Adobe Photoshop.',
          ],
        },
      ],
    },

    [INFO_PAGE_IDS.PRIVACY]: {
      title: 'Privacy Policy',
      subtitle: 'How Photoshop Studio handles account data, projects, local storage, and analytics.',
      sections: [
        {
          heading: '1. Account Registration & Authentication',
          paragraphs: [
            'You can use the Photoshop Studio editor as a guest without creating an account. If you choose to register or sign in, authentication is handled by Firebase Authentication (email/password and, where enabled, Google sign-in).',
            'When you sign in, we process your Firebase user ID (UID), email address, display name (if provided), account role, and subscription status to authenticate your session and sync your user profile with our backend.',
          ],
        },
        {
          heading: '2. Project & Document Storage',
          paragraphs: [
            'Image editing operations, canvas rendering, filters, and local PSD/image exports are performed locally in your browser.',
            'To protect against accidental data loss when the cloud backend is sleeping or offline, Photoshop Studio stores unsaved document recovery snapshots locally in your browser using IndexedDB (with a localStorage fallback).',
            'When you are signed in and explicitly save a cloud project, your serialized project document is transmitted to our backend and stored in Google Cloud Firestore.',
          ],
        },
        {
          heading: '3. Anonymous Analytics & Consent Mechanism',
          paragraphs: [
            'First-party usage analytics in Photoshop Studio are strictly gated behind explicit user consent. Before you grant consent ("Accept analytics"), no first-party analytics visitor ID, session ID, pageview, or activity event is recorded.',
            'If you grant consent, Photoshop Studio generates pseudonymous browser identifiers (a visitor ID in localStorage and a session ID in sessionStorage) and records: sanitized page paths (query strings and hashes stripped), page titles, session heartbeats/duration, feature activity events (such as upload, export, or save counts), browser/device/OS category derived from the user-agent string, coarse country/city when provided by Cloudflare edge headers, and external referrer origin / UTM source metadata.',
            'Verification of implementation: First-party analytics never store raw visitor IP addresses and never collect your uploaded images, canvas pixels, layer text, or document content.',
            'Separately, the application HTML loads Google tag (gtag.js) for basic aggregate telemetry; you may use browser extensions or Privacy Preferences to control tracking.',
          ],
        },
        {
          heading: '4. Cookies & Browser Storage',
          paragraphs: [
            'Photoshop Studio uses browser localStorage, sessionStorage, and IndexedDB for essential preferences (such as dark/light theme), Firebase authentication state, local unsaved-work recovery, and your analytics consent choice. See our Cookie Policy for full details.',
          ],
        },
        {
          heading: '5. Third-Party Service Providers',
          list: [
            'Google Firebase (Authentication & Cloud Firestore) for user accounts, roles, templates, and cloud-saved projects.',
            'Cloudflare (static asset hosting and API proxy worker) for delivering the web application and forwarding API requests.',
            'Backend API hosting infrastructure for authenticated project, admin, and analytics endpoints.',
          ],
        },
        {
          heading: '6. Data Retention, Deletion & Privacy Requests',
          paragraphs: [
            'You can withdraw analytics consent at any time via Privacy Preferences; doing so immediately stops first-party analytics tracking and deletes your local visitor and session identifiers.',
            'You can delete individual cloud projects from your dashboard or clear local recovery data by clearing browser site storage. To request account deletion or assistance with personal data, please contact us using the details in Contact Us.',
          ],
        },
        {
          heading: '7. Security Practices & Limitations',
          paragraphs: [
            'Protected backend endpoints verify Firebase ID tokens and enforce server-side role checks. Communication in production uses HTTPS. However, no internet transmission or storage system is 100% immune to security risks, and you should maintain independent backups of important work.',
          ],
        },
        {
          heading: '8. Children’s Privacy & Policy Updates',
          paragraphs: [
            'Photoshop Studio is not directed to children under 13 (or the applicable minimum age in your jurisdiction), and we do not knowingly collect personal data from children.',
            'We may update this Privacy Policy as the application evolves. The "Last updated" date at the top of this modal reflects the most recent revision.',
          ],
        },
        {
          heading: '9. Contact Information',
          paragraphs: [contactText],
        },
      ],
    },

    [INFO_PAGE_IDS.TERMS]: {
      title: 'Terms of Service',
      subtitle: 'Rules and conditions for using Photoshop Studio.',
      sections: [
        {
          heading: '1. Acceptance of Terms',
          paragraphs: [
            'By accessing or using Photoshop Studio, you agree to be bound by these Terms of Service. If you do not agree, please discontinue use of the application.',
          ],
        },
        {
          heading: '2. Eligibility & Account Responsibilities',
          paragraphs: [
            'You must be legally capable of agreeing to these terms in your jurisdiction. If you create an account, you are responsible for maintaining the confidentiality of your login credentials and all activity under your account.',
          ],
        },
        {
          heading: '3. Acceptable & Prohibited Use',
          list: [
            'Do not use Photoshop Studio for unlawful, infringing, abusive, or harmful purposes.',
            'Do not attempt to bypass authentication, probe or disrupt backend services, or upload malicious/executable payloads disguised as project files.',
            'Do not scrape, reverse-engineer protected backend endpoints, or abuse API rate limits.',
          ],
        },
        {
          heading: '4. User Ownership & Copyright Responsibility',
          paragraphs: [
            'You retain full ownership and intellectual property rights to the images you upload and the designs you create in Photoshop Studio.',
            'You are solely responsible for ensuring you hold all necessary rights, licenses, and permissions for any images, fonts, or assets you upload, edit, or export.',
          ],
        },
        {
          heading: '5. Project Storage & Backup Limitations',
          paragraphs: [
            'Local browser recovery and cloud project storage are provided as conveniences and are subject to browser storage limits, quota rules, and service availability. Always export and maintain independent backups of critical work.',
          ],
        },
        {
          heading: '6. Free Features & Future Paid Features',
          paragraphs: [
            'Core editing features are currently available free of charge. Photoshop Studio’s account schema includes support for subscription tiers, and optional paid features or plans may be introduced in the future with clear notice.',
          ],
        },
        {
          heading: '7. AI-Assisted Feature Limitations',
          paragraphs: [
            'Where client-side AI-assisted tools (such as background removal or inpainting) are available, results are generated automatically and may contain artifacts or inaccuracies. Always review outputs before publishing or commercial use.',
          ],
        },
        {
          heading: '8. Service Availability, IP & Termination',
          paragraphs: [
            'We may modify, suspend, or maintain the service at any time without guaranteed uptime. All Photoshop Studio branding, interface design, and built-in application code remain the property of WebToolOcean. Photoshop Studio is independent from and not affiliated with Adobe Inc.',
            'We reserve the right to suspend or terminate accounts that violate these terms.',
          ],
        },
        {
          heading: '9. Limitation of Liability & Changes',
          paragraphs: [
            'Photoshop Studio is provided "as is" and "as available" without warranties of any kind. To the maximum extent permitted by law, WebToolOcean shall not be liable for any indirect, incidental, or consequential damages, or loss of data or designs.',
            'We may update these Terms from time to time; continued use after updates constitutes acceptance.',
          ],
        },
        {
          heading: '10. Governing Law',
          paragraphs: [
            legalJurisdiction
              ? `These Terms are governed by the laws of ${legalJurisdiction}, without regard to conflict-of-law principles.`
              : '[GOVERNING_LAW_JURISDICTION_PLACEHOLDER — Configure VITE_LEGAL_JURISDICTION before publishing final legal jurisdiction.]',
          ],
        },
      ],
    },

    [INFO_PAGE_IDS.COOKIES]: {
      title: 'Cookie Policy',
      subtitle: 'How browser storage and analytics consent work in Photoshop Studio.',
      sections: [
        {
          heading: '1. Essential Browser Storage',
          paragraphs: [
            'Photoshop Studio relies on browser storage (localStorage, sessionStorage, and IndexedDB) to provide core editor functionality:',
          ],
          list: [
            'Editor Theme Preferences (localStorage: image_convert_editor_theme, image_convert_editor_theme_v) to remember your dark/light workspace theme.',
            'Unsaved Document Recovery (IndexedDB: pstudio_recovery_db and localStorage fallback pstudio_recovery_fallback_v1) to protect your layers and edits from unexpected reloads or backend wake-up delays.',
            'Authentication State (Firebase Auth browser storage) to keep signed-in users authenticated across page reloads.',
          ],
        },
        {
          heading: '2. Analytics Consent Storage',
          paragraphs: [
            'Your first-party analytics preference is stored in localStorage under pstudio_analytics_consent with values "granted" or "denied".',
          ],
        },
        {
          heading: '3. When You Accept vs. Decline Analytics',
          list: [
            'Accept analytics ("granted"): Generates a pseudonymous visitor ID (pstudio_visitor_id in localStorage) and session ID (pstudio_session_id in sessionStorage) and enables first-party pageview, session heartbeat, and feature usage tracking.',
            'Decline ("denied"): No first-party analytics tracking is started. If you previously accepted and later decline, Photoshop Studio immediately stops tracking and deletes pstudio_visitor_id and pstudio_session_id from browser storage.',
          ],
        },
        {
          heading: '4. Changing Consent or Clearing Storage',
          paragraphs: [
            'You can review or change your analytics consent choice at any time by opening About Us → Privacy Preferences.',
            'You can also clear all cookies and site data (localStorage, sessionStorage, and IndexedDB) through your browser settings at any time.',
          ],
        },
      ],
    },

    [INFO_PAGE_IDS.DISCLAIMER]: {
      title: 'Disclaimer',
      subtitle: 'Important notices regarding independence, backups, exports, and AI tools.',
      sections: [
        {
          heading: 'Independent Application',
          paragraphs: [
            'Photoshop Studio is an independent browser-based image editing application created by WebToolOcean. It is not affiliated with, endorsed by, or connected to Adobe Inc. or Adobe Photoshop.',
          ],
        },
        {
          heading: 'Backups & Export Results',
          paragraphs: [
            'While Photoshop Studio provides local recovery and optional cloud saving, you are responsible for maintaining backups of important projects and source files.',
            'Editing, font rendering, PSD import/export fidelity, and image compression results may vary depending on browser capabilities, device memory, and file complexity.',
          ],
        },
        {
          heading: 'AI Features & User Content Rights',
          paragraphs: [
            'Automated or AI-assisted features, when available, may produce unexpected or imperfect results and should be reviewed carefully.',
            'You are solely responsible for verifying that you have the necessary copyright and usage rights for any content you upload, edit, or export.',
          ],
        },
      ],
    },

    [INFO_PAGE_IDS.CONTACT]: {
      title: 'Contact Us',
      subtitle: 'Questions, feedback, or privacy and account support.',
      sections: [
        {
          heading: 'Support & Privacy Requests',
          paragraphs: [
            supportEmail
              ? 'For technical support, bug reports, account deletion requests, or privacy inquiries regarding Photoshop Studio, please reach out via email below.'
              : 'No support email address is currently configured in this deployment. Set VITE_SUPPORT_EMAIL in the environment configuration to display your official support address.',
          ],
        },
        {
          heading: 'Official Website',
          paragraphs: [
            `Application URL: ${config?.url || 'https://photoshop.webtoolocean.com'}`,
          ],
        },
      ],
    },

    [INFO_PAGE_IDS.PREFERENCES]: {
      title: 'Privacy Preferences',
      subtitle: 'Manage your first-party analytics consent at any time.',
      sections: [],
    },
  };
}
