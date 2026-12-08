import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDriveCentricUrl } from '../extension/shared/deeplink-parser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const manifestJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'extension/manifest.json'), 'utf8'));
const popupHtml = fs.readFileSync(path.join(ROOT, 'extension/popup.html'), 'utf8');
const popupCss = fs.readFileSync(path.join(ROOT, 'extension/popup.css'), 'utf8');
const popupJs = fs.readFileSync(path.join(ROOT, 'extension/popup.js'), 'utf8');
const interceptorJs = fs.readFileSync(path.join(ROOT, 'extension/content/link-interceptor.js'), 'utf8');
const openerJs = fs.readFileSync(path.join(ROOT, 'extension/shared/drivecentric-main-opener.js'), 'utf8');
const macScript = fs.readFileSync(path.join(ROOT, 'os-protocol/install-macos.sh'), 'utf8');

test('deeplink parser extracts UUID leadId and optional storeId across all formats', () => {
  const lead = '11111111-1111-4111-8111-111111111111';
  const store = '22222222-2222-4222-8222-222222222222';

  const bare = parseDriveCentricUrl(`drivecentric://lead/${lead}`);
  assert.equal(bare?.leadId, lead);
  assert.equal(bare?.storeId, '');

  assert.equal(parseDriveCentricUrl(`drivecentric:/${lead}`)?.leadId, lead);
  assert.equal(parseDriveCentricUrl(`drivecentric://${lead}`)?.leadId, lead);
  assert.equal(parseDriveCentricUrl(`drivecentric:${lead}`)?.leadId, lead);

  const withQuery = parseDriveCentricUrl(`drivecentric://lead/${lead}?storeId=${store}`);
  assert.equal(withQuery?.leadId, lead);
  assert.equal(withQuery?.storeId, store);

  const withPath = parseDriveCentricUrl(`drivecentric://store/${store}/lead/${lead}`);
  assert.equal(withPath?.leadId, lead);
  assert.equal(withPath?.storeId, store);

  // Malformed percent sequences should not throw
  assert.doesNotThrow(() => parseDriveCentricUrl('drivecentric://lead/%E0%A4%A'));

  assert.equal(parseDriveCentricUrl('not-a-deeplink'), null);
  assert.equal(parseDriveCentricUrl('drivecentric://'), null);
});

test('security invariants: trusted clicks, no web_accessible launcher, no innerHTML, no closeAll', () => {
  assert.equal(manifestJson.web_accessible_resources, undefined);
  assert.match(interceptorJs, /!event\.isTrusted/);
  assert.doesNotMatch(interceptorJs, /dataset\.dcDeeplinkExtension/);
  assert.doesNotMatch(popupJs, /\.innerHTML\s*=/);
  assert.doesNotMatch(openerJs, /closeAll\s*\(/);
  assert.doesNotMatch(macScript, /python3/);
  assert.match(macScript, /\^\[a-p\]\{32\}\$/);
});

test('popup markup enforces accessibility and single-task hierarchy', () => {
  assert.match(popupHtml, /<label[^>]*for="lead-id-input"[^>]*>Lead ID<\/label>/);
  assert.doesNotMatch(popupHtml, /id="paste-btn"/);
  assert.match(popupHtml, /id="settings-toggle"[^>]*aria-label="Settings"[^>]*aria-expanded="false"/);
  assert.match(popupHtml, /id="status-dot"[^>]*aria-label="/);
  assert.match(popupHtml, /id="open-btn"[^>]*disabled/);
  assert.match(popupHtml, /id="tabs-disclosure-panel"[^>]*inert/);
  assert.match(popupHtml, /id="tools-disclosure-panel"[^>]*inert/);
  assert.match(popupHtml, /id="activity-disclosure-panel"[^>]*inert/);
  assert.doesNotMatch(popupHtml, /Quick Open Lead/);
});

test('popup stylesheet enforces 400px fluid width, 48px/52px targets, 0fr/1fr disclosure, focus, and reduced motion', () => {
  assert.match(popupCss, /inline-size:\s*400px;\s*max-inline-size:\s*100%;/);
  assert.match(popupCss, /--control-min-h:\s*48px;/);
  assert.match(popupCss, /@media\s*\(pointer:\s*coarse\)[\s\S]*--control-min-h:\s*52px;/);
  assert.match(popupCss, /\.joined-input[\s\S]*min-inline-size:\s*0;/);
  assert.match(popupCss, /grid-template-rows:\s*0fr;/);
  assert.match(popupCss, /grid-template-rows:\s*1fr;/);
  assert.match(popupCss, /:focus-visible/);
  assert.match(popupCss, /\.feedback-row:empty\s*\{\s*display:\s*none;\s*\}/);
  assert.match(popupCss, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
});

test('popup script enforces Escape close, inert toggling, and failure ID preservation', () => {
  assert.match(popupJs, /event\.key === 'Escape'/);
  assert.match(popupJs, /panel\.inert = !open;/);
  assert.doesNotMatch(popupJs, /navigator\.clipboard\.readText/);
  assert.match(popupJs, /Your lead ID was kept so you can retry/);
});

test('v0.1.5 export privacy: allowlist/PII sync, zero innerHTML, CSV formula neutralization, and modal cleanup', () => {
  const bridgeJs = fs.readFileSync(path.join(ROOT, 'extension/content/drivecentric-bridge.js'), 'utf8');

  assert.doesNotMatch(bridgeJs, /\.innerHTML\s*=/);
  assert.match(bridgeJs, /activeModalCleanup/);
  assert.match(bridgeJs, /\[=\+\\-@\|\]/);
  assert.match(popupJs, /\[=\+\\-@\|\]/);
  assert.doesNotMatch(bridgeJs, /navigator\.clipboard\.writeText/);

  // Every pii: true key in FIELD_CATALOG must exist in PII_KEYS and NOT in ALLOWED_EXPORT_KEYS.
  const piiCatalogKeys = [...bridgeJs.matchAll(/\{\s*key:\s*'([^']+)'[^}]*pii:\s*true/g)].map((m) => m[1]);
  assert.ok(piiCatalogKeys.length >= 16);

  const piiSetBlock = openerJs.match(/const PII_KEYS = new Set\(\[([\s\S]*?)\]\);/)?.[1] || '';
  const allowSetBlock = openerJs.match(/const ALLOWED_EXPORT_KEYS = new Set\(\[([\s\S]*?)\]\);/)?.[1] || '';
  const piiKeys = new Set([...piiSetBlock.matchAll(/'([^']+)'/g)].map((m) => m[1]));
  const allowedKeys = new Set([...allowSetBlock.matchAll(/'([^']+)'/g)].map((m) => m[1]));

  for (const key of piiCatalogKeys) {
    assert.ok(piiKeys.has(key), `PII key ${key} missing from PII_KEYS`);
    assert.ok(!allowedKeys.has(key), `PII key ${key} must not be in ALLOWED_EXPORT_KEYS`);
  }
  for (const key of piiKeys) {
    assert.ok(!allowedKeys.has(key), `PII key ${key} overlaps ALLOWED_EXPORT_KEYS`);
  }
});

test('v0.1.5 GitHub update notification: strict URL validation, credentials omit, and visible focus ring', () => {
  const bgJs = fs.readFileSync(path.join(ROOT, 'extension/background.js'), 'utf8');
  assert.match(bgJs, /isValidGitHubReleaseUrl/);
  assert.match(bgJs, /u\.pathname\.startsWith\('\/jelizarovas\/drivecentric-lead-deeplink\/releases\/'\)/);
  assert.match(bgJs, /credentials:\s*'omit'/);
  assert.match(popupJs, /isValidGitHubReleaseUrl/);
  assert.match(popupHtml, /id="update-link"[\s\S]*rel="noopener noreferrer"[\s\S]*hidden/);
  assert.match(popupCss, /\.update-pill:focus-visible\s*\{[\s\S]*outline:\s*2px solid #93c5fd;/);
  assert.doesNotMatch(popupCss, /var\(--focus-ring\)/);
});

test('enterprise security hardening: least-privilege manifest, 3-tier IPC, session logs, trusted export clicks, closed shadow toast, and macOS quoting', () => {
  const bgJs = fs.readFileSync(path.join(ROOT, 'extension/background.js'), 'utf8');
  const bridgeJs = fs.readFileSync(path.join(ROOT, 'extension/content/drivecentric-bridge.js'), 'utf8');
  const launcherJs = fs.readFileSync(path.join(ROOT, 'extension/launcher.js'), 'utf8');
  const managedSchema = JSON.parse(fs.readFileSync(path.join(ROOT, 'extension/managed_schema.json'), 'utf8'));

  // Manifest least privilege & CSP
  assert.ok(!manifestJson.permissions.includes('tabs'), 'tabs permission should be removed');
  assert.deepEqual(manifestJson.content_scripts[0].matches, ['https://*/*', 'http://*/*']);
  assert.equal(manifestJson.storage?.managed_schema, 'managed_schema.json');
  assert.match(manifestJson.content_security_policy?.extension_pages || '', /script-src 'self'/);
  assert.ok(managedSchema.properties?.allowedLinkOrigins && managedSchema.properties?.disableExport);

  // 3-tier IPC & session storage
  assert.match(bgJs, /sender\.id !== chrome\.runtime\.id/);
  assert.match(bgJs, /function isPopupSender/);
  assert.match(bgJs, /function isDriveCentricTopFrameSender/);
  assert.match(bgJs, /chrome\.storage\?\.session/);
  assert.match(bgJs, /chrome\.tabs\.query\(\{\s*url:\s*DRIVECENTRIC_MATCH_PATTERNS\s*\}\)/);
  assert.doesNotMatch(bgJs, /chrome\.tabs\.query\(\{\s*\}\)/);

  // Export trusted clicks, closed Shadow DOM toast, listStores allowlist, launcher UUID preflight, macOS quoting
  assert.match(bridgeJs, /if \(!e\.isTrusted\) return;/);
  assert.match(interceptorJs, /attachShadow\(\{\s*mode:\s*'closed'\s*\}\)/);
  assert.match(openerJs, /SAFE_STORE_GETTERS/);
  assert.doesNotMatch(openerJs, /storeServiceMethods/);
  assert.match(launcherJs, /UUID_RE\.test\(extracted\.leadId\)/);
  assert.match(macScript, /does not start with "drivecentric:"/);
  assert.match(macScript, /quoted form of \\"--profile-directory=/);
});

test('filter presets & data-layer stage exclusions: Tier-2 sender guards, RxJS Observable filtering, and zero innerHTML', () => {
  const bgJs = fs.readFileSync(path.join(ROOT, 'extension/background.js'), 'utf8');
  const bridgeJs = fs.readFileSync(path.join(ROOT, 'extension/content/drivecentric-bridge.js'), 'utf8');
  const managedSchema = JSON.parse(fs.readFileSync(path.join(ROOT, 'extension/managed_schema.json'), 'utf8'));

  // Managed enterprise policy parity
  assert.ok(managedSchema.properties?.disableFilterPresets, 'managed_schema.json must expose disableFilterPresets');
  assert.match(bgJs, /disableFilterPresets/);
  assert.match(bgJs, /KNOWN_STAGE_KEYS/);
  assert.match(bgJs, /sanitizePipelineFiltersPayload/);

  // Tier-2 guards on all 3 new filter/stage message handlers
  for (const type of ['DC_GET_PIPELINE_FILTERS', 'DC_SET_STAGE_EXCLUSIONS', 'DC_APPLY_PIPELINE_FILTERS']) {
    const idx = bgJs.indexOf(`message.type === '${type}'`);
    assert.ok(idx !== -1, `background.js must handle ${type}`);
    const slice = bgJs.slice(idx, idx + 1400);
    assert.match(slice, /isDriveCentricTopFrameSender\(sender\)/, `${type} must require DriveCentric top-frame sender`);
    assert.match(slice, /settings\.disableFilterPresets/, `${type} must honor managed disableFilterPresets policy`);
  }

  // Data-layer RxJS Observable filtering & export raw-count preservation in drivecentric-main-opener.js
  assert.match(openerJs, /dcLeadDeeplinkOrigGetSmartListDetailsV1/);
  assert.match(openerJs, /dcLeadDeeplinkExportRawCountsV1/);
  assert.match(openerJs, /dcLeadDeeplinkBypassPagerOnceV1/);
  assert.match(openerJs, /rollbackUnemitted/);
  assert.match(openerJs, /shouldExcludeLeadItem/);
  assert.match(openerJs, /\[PipelineView Applied Filters\] Clear Filters/);
  assert.match(openerJs, /\[PipelineView Open Filters\] Add active filter/);
  assert.match(openerJs, /\[PipelineView Applied Filters\] Set Date filter/);
  assert.match(openerJs, /action === 'switch-store'/);
  assert.match(bgJs, /async function switchStoreInDriveCentric/);

  // UI bridge invariants: Presets button & modal, preset cap, zero innerHTML, trusted click/drag checks
  assert.match(bridgeJs, /dc-presets-btn/);
  assert.match(bridgeJs, /dcFilterPresetsV1/);
  assert.match(bridgeJs, /dcStageExclusionsV1/);
  assert.match(bridgeJs, /MAX_SAVED_PRESETS/);
  assert.match(bridgeJs, /if \(!e\.isTrusted \|\| !dragPresetId/);
  assert.doesNotMatch(bridgeJs, /\.innerHTML\s*=/);
});

test('store-switch safety: selectable-store precheck, modal guard, response validation, and enterprise lock', async () => {
  const bgJs = fs.readFileSync(path.join(ROOT, 'extension/background.js'), 'utf8');
  const { executeDriveCentricRequest } = await import('../extension/shared/drivecentric-main-opener.js');

  // Background hardening invariants
  assert.match(bgJs, /const \{ settings, lockedKeys \} = await getEffectiveSettings\(\);/);
  assert.match(bgJs, /status: 'store-locked'/);
  assert.match(bgJs, /const storeSwitchInFlight = new Map\(\);/);
  assert.match(bgJs, /function reloadTabAndWait\(/);
  assert.match(bgJs, /async function waitForTabStoreId\(/);
  assert.match(bgJs, /switchResult\?\.status === 'no-store-access'/);
  assert.match(bgJs, /switchResult\?\.status === 'close-current-lead'/);

  const STORE_A = '11111111-1111-4111-8111-111111111111';
  const STORE_B = '22222222-2222-4222-8222-222222222222';
  const STORE_DENIED = '33333333-3333-4333-8333-333333333333';

  const makeObs = (fn) => ({
    subscribe(observer) {
      fn(observer);
      return { unsubscribe() {} };
    }
  });

  const runWithMock = async ({ selectableStores, changeStoreImpl, openDialogs = [], modalBehavior = 'auto-close', targetStoreId = STORE_B }) => {
    let changeStoreCalled = 0;
    const openerSvc = { openCarousel: () => {}, dialogService: { openV2: () => {}, openDialogs } };
    const storeSvc = { getStoreGuid: () => STORE_A, getCurrentStoreId: () => STORE_A };
    const changeStoreSvc = {
      getSelectableStores: () => selectableStores,
      changeStore: (id) => {
        changeStoreCalled += 1;
        return changeStoreImpl(id);
      }
    };

    const prevWindow = globalThis.window;
    const prevDocument = globalThis.document;
    const prevLocation = globalThis.location;
    try {
      globalThis.location = { protocol: 'https:', hostname: 'live.drivecentric.io' };
      globalThis.document = { querySelectorAll: () => [] };
      const mockWindow = {
        setTimeout,
        clearTimeout,
        getComputedStyle: () => ({ display: 'block', visibility: 'visible' }),
        getAllAngularTestabilities: () => [
          {
            _destroyRef: {
              records: new Map([
                [1, { value: openerSvc }],
                [2, { value: storeSvc }],
                [3, { value: changeStoreSvc }]
              ])
            }
          }
        ]
      };
      mockWindow.top = mockWindow;
      globalThis.window = mockWindow;
      const result = await executeDriveCentricRequest({
        action: 'switch-store',
        modalBehavior,
        target: { provider: 'drivecentric', crmStoreId: targetStoreId }
      });
      return { result, changeStoreCalled };
    } finally {
      globalThis.window = prevWindow;
      globalThis.document = prevDocument;
      globalThis.location = prevLocation;
    }
  };

  // 1. Unauthorized store: pre-check blocks BEFORE calling changeStore
  const denied = await runWithMock({
    selectableStores: makeObs((o) => o.next([{ storeId: STORE_A }, { storeId: STORE_B }])),
    changeStoreImpl: () => makeObs((o) => o.next({ hasStoreGroupChanged: false })),
    targetStoreId: STORE_DENIED
  });
  assert.equal(denied.result.status, 'no-store-access');
  assert.equal(denied.changeStoreCalled, 0);

  // 2. Open non-lead dialog: blocks BEFORE calling changeStore (protects unsaved work)
  const blockedModal = await runWithMock({
    selectableStores: makeObs((o) => o.next([{ storeId: STORE_A }, { storeId: STORE_B }])),
    changeStoreImpl: () => makeObs((o) => o.next({ hasStoreGroupChanged: false })),
    openDialogs: [{ ref: { componentInstance: {} } }]
  });
  assert.equal(blockedModal.result.status, 'close-current-lead');
  assert.equal(blockedModal.changeStoreCalled, 0);

  // 3. Empty complete, null, and error-shaped changeStore responses are rejected (never 'switched')
  for (const impl of [
    () => makeObs((o) => o.complete()),
    () => makeObs((o) => o.next(null)),
    () => makeObs((o) => o.next({ error: 'Access denied' })),
    () => makeObs((o) => o.error(new Error('HTTP 403 https://internal/api')))
  ]) {
    const res = await runWithMock({
      selectableStores: makeObs((o) => o.next([{ storeId: STORE_A }, { storeId: STORE_B }])),
      changeStoreImpl: impl
    });
    assert.equal(res.result.status, 'switch-failed');
    assert.equal(res.result.detail, undefined, 'must not leak raw error details');
  }

  // 4. Different store group triggers relogin-required
  const relogin = await runWithMock({
    selectableStores: makeObs((o) => o.next([{ storeId: STORE_A }, { storeId: STORE_B }])),
    changeStoreImpl: () => makeObs((o) => o.next({ hasStoreGroupChanged: true }))
  });
  assert.equal(relogin.result.status, 'relogin-required');

  // 5. Authorized store with clean response succeeds
  const ok = await runWithMock({
    selectableStores: makeObs((o) => o.next([{ storeId: STORE_A }, { storeId: STORE_B }])),
    changeStoreImpl: () => makeObs((o) => o.next({ hasStoreGroupChanged: false }))
  });
  assert.equal(ok.result.status, 'switched');
  assert.equal(ok.changeStoreCalled, 1);
});

test('v0.2.3 features: default-off Tools toggles, sync persistence, Appointments stage/presets, and rolling dates', () => {
  const bgJs = fs.readFileSync(path.join(ROOT, 'extension/background.js'), 'utf8');
  const bridgeJs = fs.readFileSync(path.join(ROOT, 'extension/content/drivecentric-bridge.js'), 'utf8');
  const popupHtml = fs.readFileSync(path.join(ROOT, 'extension/popup.html'), 'utf8');
  const popupJs = fs.readFileSync(path.join(ROOT, 'extension/popup.js'), 'utf8');

  // Default-off Tools toggles + sync/local timestamped persistence
  assert.match(bgJs, /enableExport:\s*false/);
  assert.match(bgJs, /enableStageFilter:\s*false/);
  assert.match(bgJs, /enableFilterPresets:\s*false/);
  assert.match(bgJs, /chrome\.storage\?\.sync\?\.get/);
  assert.match(bgJs, /const updatedAt = Date\.now\(\)/);
  assert.match(bgJs, /settingsSaveQueue/);
  assert.match(bgJs, /dcFeatureFlags/);
  assert.match(bgJs, /message\.type === 'DC_GET_FEATURE_FLAGS'/);
  assert.match(popupHtml, /id="toggle-export"/);
  assert.match(popupHtml, /id="toggle-stage-filter"/);
  assert.match(popupHtml, /id="toggle-filter-presets"/);
  assert.match(popupJs, /locked\.has\('enableExport'\)/);

  // Export modal drag-and-drop without handles/numbers + left<->right drag
  assert.doesNotMatch(bridgeJs, /dc-em-handle/);
  assert.doesNotMatch(bridgeJs, /dc-em-index/);
  assert.match(bridgeJs, /moveOrInsertSelectedColumn/);
  assert.match(bridgeJs, /is-remove-target/);

  // Appointments presets, Last Attempt filter, and dynamic rolling dates
  assert.match(openerJs, /clampMonthsAgo/);
  assert.match(openerJs, /dcLeadDeeplinkLastAttemptFilterV1/);
  assert.match(openerJs, /shouldExcludeByLastAttempt/);
  assert.match(bgJs, /sanitizeRollingDate/);
  assert.match(bgJs, /sanitizeLastAttemptFilter/);
  assert.match(bridgeJs, /dcAppointmentFilterPresetsV1/);
  assert.match(bridgeJs, /dcLastAttemptFilterV1/);
  assert.match(bridgeJs, /areaName === 'managed'/);
});
