import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/config/site') {
      return { url: 'mock://site-config', shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'mock://site-config') {
      return {
        format: 'module',
        source: `export const site = { name: 'Photoshop Studio', url: 'https://photoshop.webtoolocean.com', supportEmail: '', legalJurisdiction: '' };`,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

test('infoPagesContent covers all 7 menu items and 6 footer links without placeholder lorem ipsum', async () => {
  const {
    INFO_MENU_ITEMS,
    INFO_FOOTER_LINKS,
    INFO_PAGE_IDS,
    INFO_LAST_UPDATED,
    getInfoPagesContent,
  } = await import('../src/components/info/infoPagesContent.js');

  assert.equal(INFO_MENU_ITEMS.length, 7);
  assert.equal(INFO_FOOTER_LINKS.length, 6);
  assert.ok(INFO_LAST_UPDATED.length > 0);

  const pages = getInfoPagesContent({
    url: 'https://photoshop.webtoolocean.com',
    supportEmail: '',
    legalJurisdiction: '',
  });

  for (const item of INFO_MENU_ITEMS) {
    assert.ok(pages[item.id], `Missing page content for ${item.id}`);
    assert.ok(pages[item.id].title.length > 0);
    assert.ok(pages[item.id].subtitle.length > 0);
  }

  for (const link of INFO_FOOTER_LINKS) {
    assert.ok(pages[link.id], `Missing footer target page for ${link.id}`);
  }

  const serialized = JSON.stringify(pages).toLowerCase();
  assert.equal(serialized.includes('lorem ipsum'), false);
  assert.ok(serialized.includes('not affiliated with'));
  assert.ok(serialized.includes('pstudio_analytics_consent'));
  assert.ok(serialized.includes('pstudio_visitor_id'));
  assert.ok(serialized.includes('pstudio_session_id'));
  assert.ok(serialized.includes('governing_law_jurisdiction_placeholder'));

  // Configured supportEmail & legalJurisdiction are reflected cleanly
  const configuredPages = getInfoPagesContent({
    url: 'https://photoshop.webtoolocean.com',
    supportEmail: 'support@example.test',
    legalJurisdiction: 'State of California, USA',
  });
  assert.ok(
    JSON.stringify(configuredPages[INFO_PAGE_IDS.CONTACT]).includes('https://photoshop.webtoolocean.com')
  );
  assert.ok(
    JSON.stringify(configuredPages[INFO_PAGE_IDS.TERMS]).includes('State of California, USA')
  );
});

test('InfoModal and ApplicationMenuBar wiring includes Escape/backdrop close, scroll lock, footer links, and consent reuse', () => {
  const modalSrc = fs.readFileSync(
    new URL('../src/components/info/InfoModal.jsx', import.meta.url),
    'utf8'
  );
  const menuSrc = fs.readFileSync(
    new URL('../src/pages/EditImagePage/components/ApplicationMenuBar.jsx', import.meta.url),
    'utf8'
  );
  const mobileSrc = fs.readFileSync(
    new URL('../src/pages/EditImagePage/components/MobileEditorMenus.jsx', import.meta.url),
    'utf8'
  );

  // InfoModal checks
  assert.ok(modalSrc.includes("document.body.style.overflow = 'hidden'"));
  assert.ok(modalSrc.includes("e.key === 'Escape'"));
  assert.ok(modalSrc.includes('onClick={() => onClose?.()}'));
  assert.ok(modalSrc.includes('setAnalyticsConsent'));
  assert.ok(modalSrc.includes('getAnalyticsConsent'));
  assert.ok(modalSrc.includes('subscribeAnalyticsConsent'));
  assert.ok(modalSrc.includes('INFO_FOOTER_LINKS'));

  // Top nav & mobile menu checks
  assert.ok(menuSrc.includes('data-testid="menu-btn-about"'));
  assert.ok(menuSrc.includes('data-testid="dropdown-menu-about"'));
  assert.ok(menuSrc.includes('className={styles.dropdownItem}'));
  assert.ok(menuSrc.includes('className={styles.itemLabelGroup}'));
  assert.ok(menuSrc.includes('className={styles.dropdownDivider}'));
  assert.ok(menuSrc.includes('<InfoModal'));
  assert.ok(mobileSrc.includes('onOpenInfoPage'));
});
