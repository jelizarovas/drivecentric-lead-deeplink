import { parseDriveCentricUrl } from './shared/deeplink-parser.js';
import { executeDriveCentricRequest } from './shared/drivecentric-main-opener.js';

const UUID_RE = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const DRIVECENTRIC_MATCH_PATTERNS = [
  'https://core.drivecentric.io/*',
  'https://*.drivecentric.io/*',
  'https://*.drivecentric.com/*'
];

export const DEFAULT_SETTINGS = {
  // Fallback URL when no DriveCentric tab or PWA window is currently open.
  fallbackUrl: 'https://core.drivecentric.io/',
  // Optional store GUID guard; leave blank to use whichever store is signed in.
  crmStoreId: '',
  // How to handle an already-open DriveCentric lead modal: 'auto-close' | 'stack' | 'block'
  modalBehavior: 'auto-close',
  // Unpacked dev installs only: check GitHub Releases for newer versions.
  checkForUpdates: true,
  // Optional DriveCentric UI tools (all disabled by default on fresh install; persist via chrome.storage.sync).
  enableExport: false,
  enableStageFilter: false,
  enableFilterPresets: false,
  // Managed-only policy: disable Smart List CSV export when true.
  disableExport: false,
  // Managed-only policy: disable saved filter presets & stage filtering when true.
  disableFilterPresets: false,
  // Managed-only policy: optional allowlist of web origins/wildcards for drivecentric:// links.
  allowedLinkOrigins: []
};

const RECENT_LOG_LIMIT = 12;
let inMemoryLogs = [];

function normalizeUuid(value) {
  return typeof value === 'string' && UUID_RE.test(value.trim()) ? value.trim().toLowerCase() : '';
}

function sanitizeSource(source) {
  if (!source || typeof source !== 'string') return 'extension';
  if (source === 'popup' || source === 'launcher' || source === 'extension' || source === 'web') {
    return source;
  }
  try {
    const origin = new URL(source).origin;
    return origin && origin !== 'null' ? origin : 'web';
  } catch {
    return 'web';
  }
}

export function isDriveCentricUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'core.drivecentric.io' ||
      host.endsWith('.drivecentric.io') ||
      host.endsWith('.drivecentric.com')
    );
  } catch {
    return false;
  }
}

function originMatchesPattern(origin, pattern) {
  if (typeof origin !== 'string' || typeof pattern !== 'string') return false;
  const trimmed = pattern.trim().toLowerCase();
  if (!trimmed) return false;
  let parsedOrigin;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }
  const m = trimmed.match(/^(https?):\/\/([^/:]+)(?::(\*|\d+))?$/);
  if (!m) return false;
  const [, patProto, patHost, patPort] = m;
  if (parsedOrigin.protocol !== `${patProto}:`) return false;

  const actualPort = parsedOrigin.port || (parsedOrigin.protocol === 'https:' ? '443' : '80');
  if (patPort && patPort !== '*') {
    if (actualPort !== patPort) return false;
  } else if (!patPort && parsedOrigin.port) {
    return false;
  }

  const actualHost = parsedOrigin.hostname.toLowerCase();
  if (patHost === actualHost) return true;
  if (patHost.startsWith('*.')) {
    const suffix = patHost.slice(1); // '.internal.example'
    return actualHost.endsWith(suffix) && actualHost.length > suffix.length;
  }
  if (/^\d{1,3}(\.\d{1,3}){0,2}\.\*$/.test(patHost)) {
    const prefix = patHost.slice(0, -1); // '192.168.' or '10.'
    return actualHost.startsWith(prefix) && /^\d{1,3}(\.\d{1,3}){3}$/.test(actualHost);
  }
  return false;
}

function isAllowedWebOrigin(senderUrl, allowedOrigins) {
  if (!Array.isArray(allowedOrigins) || allowedOrigins.length === 0) return true;
  if (typeof senderUrl !== 'string') return false;
  try {
    const origin = new URL(senderUrl).origin;
    if (!origin || origin === 'null') return false;
    return allowedOrigins.some((pattern) => originMatchesPattern(origin, pattern));
  } catch {
    return false;
  }
}

async function getManagedPolicy() {
  try {
    if (!chrome.storage?.managed?.get) return {};
    return (await chrome.storage.managed.get(null)) || {};
  } catch {
    return {};
  }
}

let settingsSaveQueue = Promise.resolve();

async function readStoredUserSettings() {
  let syncFlags = null;
  let localSettings = null;
  try {
    if (chrome.storage?.sync?.get) {
      const res = await chrome.storage.sync.get(['dcFeatureFlags', 'dcSettings']);
      if (res?.dcFeatureFlags && typeof res.dcFeatureFlags === 'object') {
        syncFlags = res.dcFeatureFlags;
      } else if (res?.dcSettings && typeof res.dcSettings === 'object') {
        syncFlags = {
          enableExport: Boolean(res.dcSettings.enableExport),
          enableStageFilter: Boolean(res.dcSettings.enableStageFilter),
          enableFilterPresets: Boolean(res.dcSettings.enableFilterPresets),
          updatedAt: Number(res.dcSettings.updatedAt || 0)
        };
      }
    }
  } catch {
    // fallback to local
  }
  try {
    if (chrome.storage?.local?.get) {
      const res = await chrome.storage.local.get('dcSettings');
      if (res?.dcSettings && typeof res.dcSettings === 'object') {
        localSettings = res.dcSettings;
      }
    }
  } catch {
    // ignore
  }

  const merged = { ...(localSettings || {}) };
  if (syncFlags) {
    const syncTs = Number(syncFlags.updatedAt || 0);
    const localTs = Number(localSettings?.updatedAt || 0);
    if (!localSettings || syncTs > localTs) {
      if (typeof syncFlags.enableExport === 'boolean') merged.enableExport = syncFlags.enableExport;
      if (typeof syncFlags.enableStageFilter === 'boolean') merged.enableStageFilter = syncFlags.enableStageFilter;
      if (typeof syncFlags.enableFilterPresets === 'boolean') {
        merged.enableFilterPresets = syncFlags.enableFilterPresets;
      }
      if (syncTs > 0) merged.updatedAt = syncTs;
    } else if (localTs > syncTs) {
      // Local has a newer unsynced write; retry syncing just the feature flags.
      try {
        await chrome.storage?.sync?.set?.({
          dcFeatureFlags: {
            enableExport: Boolean(localSettings.enableExport),
            enableStageFilter: Boolean(localSettings.enableStageFilter),
            enableFilterPresets: Boolean(localSettings.enableFilterPresets),
            updatedAt: localTs
          }
        });
      } catch {
        // ignore sync quota/offline errors
      }
    }
  } else if (localSettings) {
    try {
      await chrome.storage?.sync?.set?.({
        dcFeatureFlags: {
          enableExport: Boolean(localSettings.enableExport),
          enableStageFilter: Boolean(localSettings.enableStageFilter),
          enableFilterPresets: Boolean(localSettings.enableFilterPresets),
          updatedAt: Number(localSettings.updatedAt || Date.now())
        }
      });
    } catch {
      // ignore sync quota/offline errors
    }
  }
  return merged;
}

async function writeStoredUserSettings(nextSettings) {
  const updatedAt = Date.now();
  const stamped = { ...nextSettings, updatedAt };
  await chrome.storage.local.set({ dcSettings: stamped });
  try {
    await chrome.storage?.sync?.set?.({
      dcFeatureFlags: {
        enableExport: Boolean(stamped.enableExport),
        enableStageFilter: Boolean(stamped.enableStageFilter),
        enableFilterPresets: Boolean(stamped.enableFilterPresets),
        updatedAt
      }
    });
  } catch {
    // ignore sync quota/offline errors; local updatedAt takes precedence on next read
  }
}

async function getEffectiveSettings() {
  const [dcSettings, managed] = await Promise.all([
    readStoredUserSettings(),
    getManagedPolicy()
  ]);

  const settings = { ...DEFAULT_SETTINGS, ...(dcSettings || {}) };
  const lockedKeys = [];

  if (typeof managed.fallbackUrl === 'string' && isDriveCentricUrl(managed.fallbackUrl.trim())) {
    settings.fallbackUrl = managed.fallbackUrl.trim();
    lockedKeys.push('fallbackUrl');
  }
  if (typeof managed.crmStoreId === 'string') {
    const trimmed = managed.crmStoreId.trim();
    if (!trimmed || normalizeUuid(trimmed)) {
      settings.crmStoreId = trimmed ? normalizeUuid(trimmed) : '';
      lockedKeys.push('crmStoreId');
    }
  }
  if (['auto-close', 'stack', 'block'].includes(managed.modalBehavior)) {
    settings.modalBehavior = managed.modalBehavior;
    lockedKeys.push('modalBehavior');
  }
  if (typeof managed.checkForUpdates === 'boolean') {
    settings.checkForUpdates = managed.checkForUpdates;
    lockedKeys.push('checkForUpdates');
  }
  if (typeof managed.disableExport === 'boolean') {
    settings.disableExport = managed.disableExport;
    lockedKeys.push('disableExport');
    if (managed.disableExport) {
      settings.enableExport = false;
      lockedKeys.push('enableExport');
    }
  }
  if (typeof managed.disableFilterPresets === 'boolean') {
    settings.disableFilterPresets = managed.disableFilterPresets;
    lockedKeys.push('disableFilterPresets');
    if (managed.disableFilterPresets) {
      settings.enableFilterPresets = false;
      settings.enableStageFilter = false;
      lockedKeys.push('enableFilterPresets', 'enableStageFilter');
    }
  }
  if (Array.isArray(managed.allowedLinkOrigins)) {
    settings.allowedLinkOrigins = managed.allowedLinkOrigins
      .filter((v) => typeof v === 'string' && v.trim())
      .map((v) => v.trim());
    lockedKeys.push('allowedLinkOrigins');
  }

  return { settings, lockedKeys };
}

async function getSettings() {
  const { settings } = await getEffectiveSettings();
  return settings;
}

async function getRecentLogs() {
  try {
    if (chrome.storage?.session?.get) {
      const { dcRecentLogs = [] } = await chrome.storage.session.get('dcRecentLogs');
      return Array.isArray(dcRecentLogs) ? dcRecentLogs : [];
    }
  } catch {
    // fallback to in-memory
  }
  return inMemoryLogs;
}

async function appendLog(entry) {
  const existing = await getRecentLogs();
  const next = [
    {
      leadId: entry.leadId,
      source: sanitizeSource(entry.source),
      tabId: entry.tabId,
      action: entry.action,
      matchedCount: entry.matchedCount,
      bridgeStatus: entry.bridgeStatus,
      timestamp: new Date().toISOString()
    },
    ...existing
  ].slice(0, RECENT_LOG_LIMIT);
  inMemoryLogs = next;
  try {
    if (chrome.storage?.session?.set) {
      await chrome.storage.session.set({ dcRecentLogs: next });
    }
  } catch {
    // ignore session storage errors
  }
}

function extractOptionalStoreId(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const queryIndex = rawUrl.indexOf('?');
  if (queryIndex === -1) return '';
  const params = new URLSearchParams(rawUrl.slice(queryIndex + 1));
  return (params.get('storeId') || params.get('store') || params.get('crmStoreId') || '').trim();
}

/**
 * Selects the best open DriveCentric tab across regular browser windows AND installed Chrome App/PWA windows:
 *  1. Active DriveCentric tab in the last-focused window (normal, app/PWA, or popup)
 *  2. Active DriveCentric tab in an installed PWA/app window
 *  3. Active DriveCentric tab in any other window (most recently accessed)
 *  4. Any DriveCentric tab in the last-focused window (most recently accessed)
 *  5. Most recently accessed DriveCentric tab across all windows
 */
async function findBestDriveCentricTab() {
  const [allTabs, allWindows] = await Promise.all([
    chrome.tabs.query({ url: DRIVECENTRIC_MATCH_PATTERNS }),
    chrome.windows.getAll({ populate: false, windowTypes: ['normal', 'app', 'popup'] })
  ]);

  const windowById = new Map(allWindows.map((w) => [w.id, w]));
  const dcTabs = allTabs.filter((tab) => isDriveCentricUrl(tab?.url));

  if (dcTabs.length === 0) {
    return { targetTab: null, allMatchingTabs: [], windowById };
  }

  let focusedWindowId = null;
  try {
    const lastFocused = await chrome.windows.getLastFocused({
      windowTypes: ['normal', 'app', 'popup']
    });
    focusedWindowId = lastFocused?.id ?? null;
  } catch {
    focusedWindowId = null;
  }

  const byLastAccessedDesc = (a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0);

  const scoreTab = (tab) => {
    const inFocused = tab.windowId === focusedWindowId;
    const winType = windowById.get(tab.windowId)?.type;
    const isInstalledApp = winType === 'app';

    if (inFocused && tab.active) return 5;
    if (tab.active && isInstalledApp) return 4;
    if (tab.active) return 3;
    if (inFocused) return 2;
    return 1;
  };

  const sorted = [...dcTabs].sort((a, b) => {
    const scoreDiff = scoreTab(b) - scoreTab(a);
    if (scoreDiff !== 0) return scoreDiff;
    return byLastAccessedDesc(a, b);
  });

  return { targetTab: sorted[0], allMatchingTabs: sorted, windowById };
}

async function focusTabAndWindow(tab) {
  const win = await chrome.windows.get(tab.windowId);
  const updateInfo = { focused: true };
  if (win.state === 'minimized') {
    updateInfo.state = 'normal';
  }
  await chrome.windows.update(tab.windowId, updateInfo);
  await chrome.tabs.update(tab.id, { active: true });
}

function waitForTabComplete(tabId, timeoutMs = 15000) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      chrome.tabs.onUpdated.removeListener(listener);
      clearTimeout(timer);
      resolve(ok);
    };

    const listener = (updatedTabId, changeInfo) => {
      if (updatedTabId === tabId && changeInfo.status === 'complete') {
        finish(true);
      }
    };

    const timer = setTimeout(() => finish(false), timeoutMs);
    chrome.tabs.onUpdated.addListener(listener);

    // Check immediately in case the tab already completed before the listener attached.
    chrome.tabs
      .get(tabId)
      .then((tab) => {
        if (tab?.status === 'complete') finish(true);
      })
      .catch(() => finish(false));
  });
}

async function showToastInTab(tabId, text, tone = 'info') {
  try {
    await chrome.tabs.sendMessage(tabId, { type: 'DC_SHOW_TOAST', text, tone });
  } catch {
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['content/drivecentric-bridge.js']
      });
      await chrome.tabs.sendMessage(tabId, { type: 'DC_SHOW_TOAST', text, tone });
    } catch {
      // Ignore if toast injection is unavailable on this tab
    }
  }
}

async function readTabStoreId(tabId) {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId, frameIds: [0] },
      world: 'MAIN',
      func: executeDriveCentricRequest,
      args: [{ action: 'get-store-id' }]
    });
    return results?.[0]?.result?.activeStoreId || '';
  } catch {
    return '';
  }
}

const storeSwitchInFlight = new Map();

function reloadTabAndWait(tabId, timeoutMs = 20000) {
  return new Promise((resolve) => {
    let settled = false;
    let sawLoading = false;

    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      chrome.tabs.onUpdated.removeListener(onUpdated);
      chrome.tabs.onRemoved.removeListener(onRemoved);
      resolve(ok);
    };

    const onUpdated = (updatedTabId, changeInfo) => {
      if (updatedTabId !== tabId) return;
      if (changeInfo.status === 'loading') {
        sawLoading = true;
      } else if (changeInfo.status === 'complete' && sawLoading) {
        finish(true);
      }
    };

    const onRemoved = (removedTabId) => {
      if (removedTabId === tabId) finish(false);
    };

    const timer = setTimeout(() => finish(false), timeoutMs);
    chrome.tabs.onUpdated.addListener(onUpdated);
    chrome.tabs.onRemoved.addListener(onRemoved);

    chrome.tabs.reload(tabId).catch(() => finish(false));
  });
}

async function waitForTabStoreId(tabId, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab || !isDriveCentricUrl(tab.url)) {
      return { ok: false, signInRequired: true, storeId: '' };
    }
    const storeId = await readTabStoreId(tabId);
    if (storeId) {
      return { ok: true, signInRequired: false, storeId: storeId.toLowerCase() };
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return { ok: false, signInRequired: false, storeId: '' };
}

async function switchStoreInDriveCentric(tabId, storeId, modalBehavior = 'auto-close') {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId, frameIds: [0] },
      world: 'MAIN',
      func: executeDriveCentricRequest,
      args: [
        {
          action: 'switch-store',
          modalBehavior,
          target: {
            provider: 'drivecentric',
            crmStoreId: storeId
          }
        }
      ]
    });
    return results?.[0]?.result || { status: 'switch-failed' };
  } catch {
    return { status: 'switch-failed' };
  }
}

async function openLeadInDriveCentric(
  tabId,
  { customerId, crmStoreId, modalBehavior, waitForBootstrap = false, suppressWrongStoreToast = false }
) {
  await showToastInTab(tabId, `Opening DriveCentric lead ${customerId.slice(0, 8)}...`, 'info');

  const maxAttempts = waitForBootstrap ? 30 : 1;
  let result = { status: 'failed' };

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab || !isDriveCentricUrl(tab.url)) {
      return {
        status: 'sign-in-required',
        detail: 'Sign in to DriveCentric, then retry.'
      };
    }

    let results;
    try {
      results = await chrome.scripting.executeScript({
        target: { tabId, frameIds: [0] },
        world: 'MAIN',
        func: executeDriveCentricRequest,
        args: [
          {
            action: 'open-target',
            modalBehavior: modalBehavior || 'auto-close',
            target: {
              provider: 'drivecentric',
              customerId,
              crmStoreId: crmStoreId || ''
            }
          }
        ]
      });
    } catch {
      result = { status: 'unavailable', detail: 'Tab is reloading' };
      if (attempt === maxAttempts - 1) break;
      await new Promise((resolve) => setTimeout(resolve, 500));
      continue;
    }

    result = results?.[0]?.result || { status: 'failed' };
    if (result.status !== 'unavailable' || attempt === maxAttempts - 1) {
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  const toastMap = {
    opened: {
      text:
        result.mode === 'stack'
          ? `Stacked DriveCentric lead ${customerId.slice(0, 8)} (${result.openCount} open)`
          : `Opened DriveCentric lead ${customerId.slice(0, 8)}`,
      tone: 'success'
    },
    'already-open': { text: `Lead ${customerId.slice(0, 8)} is already open`, tone: 'success' },
    'close-current-lead': {
      text: 'Close the currently open DriveCentric modal first (or switch Modal Mode in Settings).',
      tone: 'warn'
    },
    'wrong-store': {
      text: 'Signed-in DriveCentric store does not match the required Store GUID.',
      tone: 'warn'
    },
    busy: { text: 'Another DriveCentric lead open request is already in progress.', tone: 'warn' },
    'sign-in-required': {
      text: 'Sign in to DriveCentric, then retry opening the lead.',
      tone: 'warn'
    },
    unavailable: {
      text: `DriveCentric Angular opener unavailable${result.detail ? ` (${result.detail})` : ''}.`,
      tone: 'warn'
    },
    'invalid-request': {
      text: `Invalid request: ${result.detail || customerId}`,
      tone: 'warn'
    },
    failed: {
      text: `Could not open lead ${customerId.slice(0, 8)} — verify this UUID is a DriveCentric customerId.`,
      tone: 'warn'
    }
  };

  if (!(suppressWrongStoreToast && result.status === 'wrong-store')) {
    const toast = toastMap[result.status] || toastMap.failed;
    await showToastInTab(tabId, toast.text, toast.tone);
  }

  return result;
}

async function handleOpenLead({ leadId, storeId, rawUrl, source = 'deeplink' }) {
  const parsed = parseDriveCentricUrl(rawUrl);
  const rawLeadId = (leadId || parsed?.leadId || '').trim();
  const normalizedLeadId = normalizeUuid(rawLeadId);
  if (!normalizedLeadId) {
    return { ok: false, status: 'invalid-request', error: 'Lead ID must be a valid UUID.' };
  }

  const { settings, lockedKeys } = await getEffectiveSettings();
  const isStorePolicyLocked = lockedKeys.includes('crmStoreId');

  // storeId is completely optional when omitted/blank, but fail closed if explicitly supplied and malformed.
  const rawExplicitStore = (storeId || parsed?.storeId || extractOptionalStoreId(rawUrl) || '').trim();
  const rawSettingStore = (settings.crmStoreId || '').trim();
  const normalizedExplicitStore = rawExplicitStore ? normalizeUuid(rawExplicitStore) : '';
  const normalizedSettingStore = rawSettingStore ? normalizeUuid(rawSettingStore) : '';

  if (rawExplicitStore && !normalizedExplicitStore) {
    return {
      ok: false,
      status: 'invalid-request',
      error: 'Store ID must be a valid UUID (or leave it empty).'
    };
  }
  if (rawSettingStore && !normalizedSettingStore) {
    return {
      ok: false,
      status: 'invalid-request',
      error: 'Store ID must be a valid UUID (or leave it empty).'
    };
  }

  // Enterprise policy lock: an explicit ?storeId= can never override a managed-policy-locked crmStoreId.
  if (
    isStorePolicyLocked &&
    normalizedSettingStore &&
    normalizedExplicitStore &&
    normalizedExplicitStore !== normalizedSettingStore
  ) {
    return {
      ok: false,
      status: 'store-locked',
      error: 'Store GUID is locked by enterprise policy.'
    };
  }

  // If enterprise policy locks crmStoreId to empty string, disable cross-store auto-switching.
  const allowAutoStoreSwitch = !(isStorePolicyLocked && !normalizedSettingStore);
  const effectiveStoreId = isStorePolicyLocked
    ? normalizedSettingStore || normalizedExplicitStore
    : normalizedExplicitStore || normalizedSettingStore;

  const { targetTab, allMatchingTabs } = await findBestDriveCentricTab();
  let chosenTab = targetTab;

  // If a storeId was passed and multiple DriveCentric tabs are open, prefer the tab signed into that store.
  if (effectiveStoreId && allMatchingTabs.length > 1) {
    for (const candidate of allMatchingTabs) {
      const tabStoreId = await readTabStoreId(candidate.id);
      if (tabStoreId && tabStoreId.toLowerCase() === effectiveStoreId) {
        chosenTab = candidate;
        break;
      }
    }
  }

  let createdNewTab = false;

  if (chosenTab) {
    await focusTabAndWindow(chosenTab);
  } else {
    if (!isDriveCentricUrl(settings.fallbackUrl)) {
      return {
        ok: false,
        status: 'invalid-request',
        error: 'No DriveCentric tab open. Set a valid DriveCentric Fallback URL in Settings.'
      };
    }
    createdNewTab = true;
    chosenTab = await chrome.tabs.create({ url: settings.fallbackUrl, active: true });
    await waitForTabComplete(chosenTab.id, 20000);
    chosenTab = await chrome.tabs.get(chosenTab.id);
    if (!isDriveCentricUrl(chosenTab.url)) {
      await appendLog({
        leadId: normalizedLeadId,
        source,
        tabId: chosenTab.id,
        action: 'opened-new-tab',
        matchedCount: allMatchingTabs.length,
        bridgeStatus: 'sign-in-required'
      });
      return {
        ok: false,
        status: 'sign-in-required',
        error: 'Sign in to DriveCentric in the opened tab, then retry.'
      };
    }
  }

  const modalBehavior = settings.modalBehavior || 'auto-close';

  let bridgeResponse = await openLeadInDriveCentric(chosenTab.id, {
    customerId: normalizedLeadId,
    crmStoreId: effectiveStoreId,
    modalBehavior,
    waitForBootstrap: createdNewTab,
    suppressWrongStoreToast: Boolean(effectiveStoreId && allowAutoStoreSwitch)
  });

  if (bridgeResponse?.status === 'wrong-store' && effectiveStoreId && allowAutoStoreSwitch) {
    const existingSwitch = storeSwitchInFlight.get(chosenTab.id);
    if (existingSwitch) {
      if (existingSwitch.targetStoreId !== effectiveStoreId) {
        bridgeResponse = {
          status: 'busy',
          detail: 'Another DriveCentric store switch is already in progress on this tab.'
        };
        await showToastInTab(chosenTab.id, bridgeResponse.detail, 'warn');
      } else {
        const joined = await existingSwitch.promise;
        if (joined?.ok) {
          bridgeResponse = await openLeadInDriveCentric(chosenTab.id, {
            customerId: normalizedLeadId,
            crmStoreId: effectiveStoreId,
            modalBehavior,
            waitForBootstrap: true
          });
        } else {
          bridgeResponse = joined?.response || {
            status: 'wrong-store',
            detail: 'Could not switch to the required Store GUID — verify you have access to that store.'
          };
        }
      }
    } else {
      const switchPromise = (async () => {
        const switchToast =
          allMatchingTabs.length > 1
            ? 'Switching DriveCentric store (other DriveCentric tabs may need a refresh)...'
            : 'Switching DriveCentric store...';
        await showToastInTab(chosenTab.id, switchToast, 'info');

        const switchResult = await switchStoreInDriveCentric(
          chosenTab.id,
          effectiveStoreId,
          modalBehavior
        );

        if (switchResult?.status === 'switched') {
          const reloaded = await reloadTabAndWait(chosenTab.id, 20000);
          if (!reloaded) {
            const resp = {
              status: 'failed',
              detail: 'Timed out waiting for DriveCentric to reload after switching stores.'
            };
            await showToastInTab(chosenTab.id, resp.detail, 'warn');
            return { ok: false, response: resp };
          }
          const postStore = await waitForTabStoreId(chosenTab.id, 15000);
          if (postStore.signInRequired) {
            const resp = {
              status: 'sign-in-required',
              detail: 'Sign in to DriveCentric, then retry opening the lead.'
            };
            await showToastInTab(chosenTab.id, resp.detail, 'warn');
            return { ok: false, response: resp };
          }
          if (!postStore.ok || postStore.storeId !== effectiveStoreId) {
            const resp = {
              status: 'wrong-store',
              detail: 'Could not verify the switched DriveCentric store — verify you have access to that store.'
            };
            await showToastInTab(chosenTab.id, resp.detail, 'warn');
            return { ok: false, response: resp };
          }
          return { ok: true, waitForBootstrap: true };
        }

        if (switchResult?.status === 'already-in-store') {
          return { ok: true, waitForBootstrap: false };
        }

        if (switchResult?.status === 'close-current-lead') {
          const resp = {
            status: 'close-current-lead',
            detail: 'Close the currently open DriveCentric modal first (or switch Modal Mode in Settings).'
          };
          await showToastInTab(chosenTab.id, resp.detail, 'warn');
          return { ok: false, response: resp };
        }

        if (switchResult?.status === 'no-store-access') {
          const resp = {
            status: 'no-store-access',
            detail: 'You do not have access to the requested DriveCentric store.'
          };
          await showToastInTab(chosenTab.id, resp.detail, 'warn');
          return { ok: false, response: resp };
        }

        if (switchResult?.status === 'relogin-required') {
          await reloadTabAndWait(chosenTab.id, 20000);
          const resp = {
            status: 'relogin-required',
            detail: 'Target store belongs to a different store group — sign in to that store group and retry.'
          };
          await showToastInTab(chosenTab.id, resp.detail, 'warn');
          return { ok: false, response: resp };
        }

        if (switchResult?.status === 'busy') {
          const resp = {
            status: 'busy',
            detail: 'Another DriveCentric lead open request is already in progress.'
          };
          await showToastInTab(chosenTab.id, resp.detail, 'warn');
          return { ok: false, response: resp };
        }

        if (switchResult?.status === 'switch-timeout') {
          const postStore = await waitForTabStoreId(chosenTab.id, 3000);
          if (postStore.ok && postStore.storeId === effectiveStoreId) {
            return { ok: true, waitForBootstrap: false };
          }
          const resp = {
            status: 'wrong-store',
            detail: 'Timed out switching DriveCentric store — please retry.'
          };
          await showToastInTab(chosenTab.id, resp.detail, 'warn');
          return { ok: false, response: resp };
        }

        const resp = {
          status: 'wrong-store',
          detail: 'Could not switch to the required Store GUID — verify you have access to that store.'
        };
        await showToastInTab(chosenTab.id, resp.detail, 'warn');
        return { ok: false, response: resp };
      })();

      storeSwitchInFlight.set(chosenTab.id, {
        targetStoreId: effectiveStoreId,
        promise: switchPromise
      });

      let switchOutcome;
      try {
        switchOutcome = await switchPromise;
      } finally {
        if (storeSwitchInFlight.get(chosenTab.id)?.promise === switchPromise) {
          storeSwitchInFlight.delete(chosenTab.id);
        }
      }

      if (switchOutcome?.ok) {
        bridgeResponse = await openLeadInDriveCentric(chosenTab.id, {
          customerId: normalizedLeadId,
          crmStoreId: effectiveStoreId,
          modalBehavior,
          waitForBootstrap: Boolean(switchOutcome.waitForBootstrap)
        });
      } else {
        bridgeResponse = switchOutcome?.response || { status: 'failed' };
      }
    }
  }

  const status = bridgeResponse?.status || 'failed';
  const ok = status === 'opened' || status === 'already-open';

  await appendLog({
    leadId: normalizedLeadId,
    source,
    tabId: chosenTab.id,
    action: createdNewTab ? 'opened-new-tab' : 'reused-existing-tab',
    matchedCount: allMatchingTabs.length,
    bridgeStatus: status
  });

  return {
    ok,
    status,
    leadId: normalizedLeadId,
    tabId: chosenTab.id,
    createdNewTab,
    matchedCount: allMatchingTabs.length,
    bridgeResponse,
    error: ok ? undefined : bridgeResponse?.detail || `DriveCentric returned: ${status}`
  };
}

async function handleGetCurrentTarget() {
  const { targetTab } = await findBestDriveCentricTab();
  if (!targetTab) {
    return { ok: false, error: 'No open DriveCentric tab or PWA window found.' };
  }

  const results = await chrome.scripting.executeScript({
    target: { tabId: targetTab.id, frameIds: [0] },
    world: 'MAIN',
    func: executeDriveCentricRequest,
    args: [{ action: 'get-current-target' }]
  });

  return {
    ok: true,
    tabId: targetTab.id,
    result: results?.[0]?.result || { status: 'failed' }
  };
}

async function handleListStores() {
  const { targetTab } = await findBestDriveCentricTab();
  if (!targetTab) {
    return { ok: false, error: 'No open DriveCentric tab or PWA window found.' };
  }

  const results = await chrome.scripting.executeScript({
    target: { tabId: targetTab.id, frameIds: [0] },
    world: 'MAIN',
    func: executeDriveCentricRequest,
    args: [{ action: 'list-stores' }]
  });

  return {
    ok: true,
    tabId: targetTab.id,
    result: results?.[0]?.result || { status: 'failed' }
  };
}

async function handleListVisibleLeads(explicitTabId = null, collectAll = false, fields = null) {
  let tabId = explicitTabId;
  if (!Number.isInteger(tabId)) {
    const { targetTab } = await findBestDriveCentricTab();
    if (!targetTab) {
      return { ok: false, error: 'No open DriveCentric tab or PWA window found.' };
    }
    tabId = targetTab.id;
  }

  const results = await chrome.scripting.executeScript({
    target: { tabId, frameIds: [0] },
    world: 'MAIN',
    func: executeDriveCentricRequest,
    args: [
      {
        action: collectAll ? 'collect-all-leads' : 'list-visible-leads',
        fields: Array.isArray(fields) ? fields : null
      }
    ]
  });

  const settings = await getSettings();
  return {
    ok: true,
    tabId,
    crmStoreId: settings.crmStoreId || '',
    result: results?.[0]?.result || { status: 'failed' }
  };
}

const GITHUB_RELEASE_API =
  'https://api.github.com/repos/jelizarovas/drivecentric-lead-deeplink/releases/latest';
const GITHUB_RELEASES_FALLBACK =
  'https://github.com/jelizarovas/drivecentric-lead-deeplink/releases/latest';
const UPDATE_CHECK_TTL_MS = 6 * 60 * 60 * 1000;

function isValidGitHubReleaseUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const u = new URL(url);
    return (
      u.protocol === 'https:' &&
      u.hostname === 'github.com' &&
      u.pathname.startsWith('/jelizarovas/drivecentric-lead-deeplink/releases/')
    );
  } catch {
    return false;
  }
}

function compareSemver(a, b) {
  const parse = (v) =>
    String(v || '')
      .replace(/^v/i, '')
      .split('.')
      .map((part) => Number.parseInt(part, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i += 1) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

async function syncUpdateBadge(hasUpdate) {
  try {
    if (!chrome.action?.setBadgeText) return;
    await chrome.action.setBadgeText({ text: hasUpdate ? '•' : '' });
    if (hasUpdate) {
      await chrome.action.setBadgeBackgroundColor({ color: '#3b82f6' });
      if (chrome.action.setBadgeTextColor) {
        await chrome.action.setBadgeTextColor({ color: '#ffffff' });
      }
    }
  } catch {
    // ignore badge errors
  }
}

async function isDevelopmentInstall() {
  try {
    if (chrome.management?.getSelf) {
      const selfInfo = await chrome.management.getSelf();
      return !selfInfo?.installType || selfInfo.installType === 'development';
    }
  } catch {
    // management API not declared; fall through to settings gate
  }
  return true;
}

async function checkForExtensionUpdate(force = false) {
  const { settings } = await getEffectiveSettings();
  if (!settings.checkForUpdates || !(await isDevelopmentInstall())) {
    await chrome.storage.local.remove('dcUpdateCheck').catch(() => {});
    await syncUpdateBadge(false);
    return null;
  }

  const currentVersion = chrome.runtime.getManifest()?.version || '0.0.0';
  const { dcUpdateCheck: rawCached = null } = await chrome.storage.local.get('dcUpdateCheck');
  const validCached =
    rawCached && rawCached.currentVersion === currentVersion ? rawCached : null;

  if (rawCached && !validCached) {
    await chrome.storage.local.remove('dcUpdateCheck');
    await syncUpdateBadge(false);
  }

  if (
    !force &&
    validCached &&
    typeof validCached.checkedAt === 'number' &&
    Date.now() - validCached.checkedAt < UPDATE_CHECK_TTL_MS
  ) {
    await syncUpdateBadge(Boolean(validCached.hasUpdate));
    return validCached;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(GITHUB_RELEASE_API, {
      credentials: 'omit',
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal
    });
    if (!res.ok) return validCached;
    const data = await res.json();
    const latestTag = typeof data?.tag_name === 'string' ? data.tag_name.trim() : '';
    const latestVersion = latestTag.replace(/^v/i, '');
    if (!latestVersion) return validCached;

    const releaseUrl = isValidGitHubReleaseUrl(data?.html_url)
      ? data.html_url
      : GITHUB_RELEASES_FALLBACK;
    const hasUpdate = compareSemver(latestVersion, currentVersion) > 0;

    const info = {
      currentVersion,
      latestVersion,
      latestTag: latestTag || `v${latestVersion}`,
      hasUpdate,
      downloadUrl: releaseUrl,
      releaseUrl,
      checkedAt: Date.now()
    };
    await chrome.storage.local.set({ dcUpdateCheck: info });
    await syncUpdateBadge(hasUpdate);
    return info;
  } catch {
    return validCached;
  } finally {
    clearTimeout(timer);
  }
}

chrome.storage?.onChanged?.addListener((_changes, areaName) => {
  if (areaName === 'managed') {
    getEffectiveSettings()
      .then(({ settings }) => {
        if (!settings.checkForUpdates) {
          chrome.storage.local.remove('dcUpdateCheck').catch(() => {});
          syncUpdateBadge(false).catch(() => {});
        }
      })
      .catch(() => {});
  }
});

chrome.runtime.onInstalled.addListener(async () => {
  chrome.storage.local.remove('dcRecentLogs').catch(() => {});
  checkForExtensionUpdate(true).catch(() => {});
  try {
    const tabs = await chrome.tabs.query({ url: DRIVECENTRIC_MATCH_PATTERNS });
    for (const tab of tabs) {
      if (!tab.id || !tab.url) continue;
      if (isDriveCentricUrl(tab.url)) {
        chrome.scripting
          .executeScript({ target: { tabId: tab.id }, files: ['content/drivecentric-bridge.js'] })
          .catch(() => {});
      }
    }
  } catch {
    // ignore startup injection errors
  }
});

chrome.runtime.onStartup.addListener(() => {
  checkForExtensionUpdate(false).catch(() => {});
});

function isPopupSender(sender) {
  if (!sender || sender.id !== chrome.runtime.id) return false;
  if (sender.frameId !== undefined && sender.frameId !== 0) return false;
  try {
    const extOrigin = new URL(chrome.runtime.getURL('')).origin;
    const parsed = new URL(sender.url || '');
    return parsed.origin === extOrigin && parsed.pathname === '/popup.html';
  } catch {
    return false;
  }
}

function isLauncherSender(sender) {
  if (!sender || sender.id !== chrome.runtime.id) return false;
  if (sender.frameId !== undefined && sender.frameId !== 0) return false;
  try {
    const extOrigin = new URL(chrome.runtime.getURL('')).origin;
    const parsed = new URL(sender.url || '');
    return parsed.origin === extOrigin && parsed.pathname === '/launcher.html';
  } catch {
    return false;
  }
}

function isDriveCentricTopFrameSender(sender) {
  return Boolean(
    sender &&
      sender.id === chrome.runtime.id &&
      Number.isInteger(sender.tab?.id) &&
      sender.frameId === 0 &&
      isDriveCentricUrl(sender.url)
  );
}

function deriveSenderSource(sender) {
  if (isPopupSender(sender)) return 'popup';
  if (isLauncherSender(sender)) return 'launcher';
  return sanitizeSource(sender?.url || 'web');
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== 'object') return false;
  if (!sender || sender.id !== chrome.runtime.id) return false;

  // Tier 3: Deeplink navigation (popup, launcher, or allowed HTTP(S) content script).
  if (message.type === 'DC_HANDLE_DEEPLINK') {
    const fromExtensionPage = isPopupSender(sender) || isLauncherSender(sender);
    (async () => {
      const { settings } = await getEffectiveSettings();
      if (!fromExtensionPage && !isAllowedWebOrigin(sender.url, settings.allowedLinkOrigins)) {
        return { ok: false, error: 'Could not open lead in DriveCentric.' };
      }
      const res = await handleOpenLead({
        leadId: message.leadId,
        storeId: message.storeId,
        rawUrl: message.url,
        source: deriveSenderSource(sender)
      });
      if (!fromExtensionPage) {
        return res.ok ? { ok: true } : { ok: false, error: 'Could not open lead in DriveCentric.' };
      }
      return res;
    })()
      .then((res) => sendResponse(res))
      .catch((err) =>
        sendResponse({
          ok: false,
          error: fromExtensionPage ? err?.message || String(err) : 'Could not open lead in DriveCentric.'
        })
      );
    return true;
  }

  // Tier 2: DriveCentric top-frame feature flag read, Smart List export & active-field scan only.
  if (message.type === 'DC_GET_FEATURE_FLAGS') {
    if (!isDriveCentricTopFrameSender(sender)) {
      sendResponse({ ok: false, error: 'Feature flags are only allowed from a DriveCentric top-level tab.' });
      return false;
    }
    (async () => {
      const { settings } = await getEffectiveSettings();
      return {
        ok: true,
        enableExport: Boolean(settings.enableExport && !settings.disableExport),
        enableStageFilter: Boolean(settings.enableStageFilter && !settings.disableFilterPresets),
        enableFilterPresets: Boolean(settings.enableFilterPresets && !settings.disableFilterPresets)
      };
    })()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
  }

  if (message.type === 'DC_EXPORT_ALL_PAGE_LEADS') {
    if (!isDriveCentricTopFrameSender(sender)) {
      sendResponse({ ok: false, error: 'Export is only allowed from a DriveCentric top-level tab.' });
      return false;
    }
    (async () => {
      const { settings } = await getEffectiveSettings();
      if (settings.disableExport) {
        return { ok: false, error: 'Smart List export is disabled by your organization.' };
      }
      if (!settings.enableExport) {
        return { ok: false, error: 'Smart List export is disabled in extension Tools.' };
      }
      return handleListVisibleLeads(
        sender.tab.id,
        true,
        Array.isArray(message.fields) ? message.fields : null
      );
    })()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
  }

  if (message.type === 'DC_DETECT_ACTIVE_FIELDS') {
    if (!isDriveCentricTopFrameSender(sender)) {
      sendResponse({ ok: false, error: 'Field detection is only allowed from a DriveCentric top-level tab.' });
      return false;
    }
    (async () => {
      const { settings } = await getEffectiveSettings();
      if (settings.disableExport) {
        return { ok: false, error: 'Smart List export is disabled by your organization.' };
      }
      if (!settings.enableExport) {
        return { ok: false, error: 'Smart List export is disabled in extension Tools.' };
      }
      const results = await chrome.scripting.executeScript({
        target: { tabId: sender.tab.id, frameIds: [0] },
        world: 'MAIN',
        func: executeDriveCentricRequest,
        args: [{ action: 'detect-active-fields' }]
      });
      return { ok: true, result: results?.[0]?.result || { status: 'ready', activeFields: [] } };
    })()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
  }

  const KNOWN_STAGE_KEYS = new Set([
    'lead',
    'engaged',
    'snoozed',
    'visit',
    'appraisal',
    'proposal',
    'sold',
    'delivered',
    'dead',
    'none'
  ]);
  const ALLOWED_ROLLING_DATES = new Set([
    'keep',
    'today',
    'last-7d',
    'last-30d',
    'last-90d',
    'last-6m',
    'this-month',
    'last-month',
    'appt-today',
    'appt-yesterday',
    'appt-tomorrow',
    'appt-last-week',
    'appt-this-week',
    'appt-next-week',
    'clear'
  ]);
  const ALLOWED_FILTER_ARRAY_KEYS = [
    'stores',
    'users',
    'teams',
    'sources',
    'makes',
    'models',
    'vehicleStatuses',
    'years',
    'tags',
    'customerTags',
    'mileages',
    'appointmentType',
    'appointmentStatus'
  ];

  const sanitizeRollingDate = (raw) => {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (ALLOWED_ROLLING_DATES.has(trimmed)) return trimmed;
    const daysMatch = trimmed.match(/^rolling-days:(\d{1,3})$/);
    if (daysMatch) {
      const n = Number(daysMatch[1]);
      if (n >= 1 && n <= 730) return `rolling-days:${n}`;
    }
    const monthsMatch = trimmed.match(/^rolling-months:(\d{1,2})$/);
    if (monthsMatch) {
      const n = Number(monthsMatch[1]);
      if (n >= 1 && n <= 24) return `rolling-months:${n}`;
    }
    return null;
  };

  const sanitizeLastAttemptFilter = (raw) => {
    if (!raw || typeof raw !== 'object') return null;
    const mode = typeof raw.mode === 'string' ? raw.mode.trim().toLowerCase() : '';
    if (mode === 'never') return { mode: 'never' };
    if (mode !== 'older' && mode !== 'within') return null;
    if (raw.unit === 'today') {
      return {
        mode,
        amount: 1,
        unit: 'today',
        includeNever: mode === 'older' ? raw.includeNever !== false : false
      };
    }
    const unit = raw.unit === 'hours' ? 'hours' : 'days';
    const maxAmount = unit === 'hours' ? 8760 : 3650;
    const amount = Math.round(Number(raw.amount));
    if (!Number.isFinite(amount) || amount < 1 || amount > maxAmount) return null;
    return {
      mode,
      amount,
      unit,
      includeNever: mode === 'older' ? raw.includeNever !== false : false
    };
  };

  const sanitizeExcludedStages = (raw) =>
    Array.isArray(raw)
      ? Array.from(
          new Set(
            raw
              .filter((s) => typeof s === 'string')
              .map((s) => s.trim().toLowerCase())
              .filter((s) => KNOWN_STAGE_KEYS.has(s))
          )
        )
      : null;

  const sanitizeLegacyExclusions = (raw) =>
    raw && typeof raw === 'object'
      ? {
          dead: Boolean(raw.dead),
          delivered: Boolean(raw.delivered),
          snoozed: Boolean(raw.snoozed)
        }
      : null;

  const sanitizePipelineFiltersPayload = (raw) => {
    if (!raw || typeof raw !== 'object') return null;
    const clean = {};
    for (const key of ALLOWED_FILTER_ARRAY_KEYS) {
      if (Array.isArray(raw[key])) {
        clean[key] = raw[key].slice(0, 250);
      }
    }
    if (raw.date && typeof raw.date === 'object') {
      clean.date = {
        dateFrom: typeof raw.date.dateFrom === 'string' ? raw.date.dateFrom.slice(0, 64) : null,
        dateTo: typeof raw.date.dateTo === 'string' ? raw.date.dateTo.slice(0, 64) : null,
        identifier: typeof raw.date.identifier === 'string' ? raw.date.identifier.slice(0, 48) : 'custom',
        displayName: typeof raw.date.displayName === 'string' ? raw.date.displayName.slice(0, 64) : ''
      };
    }
    if (raw.appointmentConfirmationStatus !== undefined && raw.appointmentConfirmationStatus !== null) {
      clean.appointmentConfirmationStatus = raw.appointmentConfirmationStatus;
    }
    if (Array.isArray(raw.appointmentItems)) {
      clean.appointmentItems = raw.appointmentItems
        .slice(0, 32)
        .filter((cat) => cat && typeof cat.keyValue === 'string' && Array.isArray(cat.options))
        .map((cat) => ({
          keyValue: cat.keyValue.slice(0, 64),
          options: cat.options
            .slice(0, 250)
            .filter((opt) => opt && typeof opt === 'object')
            .map((opt) => {
              const rawVal = opt.value;
              const safeVal =
                rawVal === null || typeof rawVal === 'boolean'
                  ? rawVal
                  : typeof rawVal === 'number' && Number.isFinite(rawVal)
                    ? rawVal
                    : typeof rawVal === 'string'
                      ? rawVal.slice(0, 128)
                      : null;
              return {
                displayName: typeof opt.displayName === 'string' ? opt.displayName.slice(0, 128) : '',
                value: safeVal,
                isSelected: true
              };
            })
        }))
        .filter((cat) => cat.options.length > 0);
    }
    if (raw.appointmentDate && typeof raw.appointmentDate === 'object') {
      clean.appointmentDate = {
        type: typeof raw.appointmentDate.type === 'string' ? raw.appointmentDate.type.slice(0, 32) : 'Today',
        startDate: typeof raw.appointmentDate.startDate === 'string' ? raw.appointmentDate.startDate.slice(0, 64) : null,
        endDate: typeof raw.appointmentDate.endDate === 'string' ? raw.appointmentDate.endDate.slice(0, 64) : null,
        formatted: typeof raw.appointmentDate.formatted === 'string' ? raw.appointmentDate.formatted.slice(0, 96) : ''
      };
    }
    return clean;
  };

  if (message.type === 'DC_GET_PIPELINE_FILTERS') {
    if (!isDriveCentricTopFrameSender(sender)) {
      sendResponse({ ok: false, error: 'Filter presets are only allowed from a DriveCentric top-level tab.' });
      return false;
    }
    (async () => {
      const { settings } = await getEffectiveSettings();
      if (settings.disableFilterPresets) {
        return { ok: false, error: 'Filter presets are disabled by your organization.' };
      }
      if (!settings.enableFilterPresets) {
        return { ok: false, error: 'Filter presets are disabled in extension Tools.' };
      }
      const results = await chrome.scripting.executeScript({
        target: { tabId: sender.tab.id, frameIds: [0] },
        world: 'MAIN',
        func: executeDriveCentricRequest,
        args: [
          {
            action: 'get-pipeline-filters',
            viewType: message.viewType === 'appointments' ? 'appointments' : 'leads'
          }
        ]
      });
      const result = results?.[0]?.result;
      if (!result || result.status !== 'ready') {
        return { ok: false, error: result?.detail || 'Leads Smart List filters unavailable.' };
      }
      return { ok: true, result };
    })()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
  }

  if (message.type === 'DC_SET_STAGE_EXCLUSIONS') {
    if (!isDriveCentricTopFrameSender(sender)) {
      sendResponse({ ok: false, error: 'Stage filters are only allowed from a DriveCentric top-level tab.' });
      return false;
    }
    (async () => {
      const { settings } = await getEffectiveSettings();
      const excludedStages =
        message.excludedStages !== undefined ? sanitizeExcludedStages(message.excludedStages) : undefined;
      const stageExclusions =
        message.stageExclusions !== undefined ? sanitizeLegacyExclusions(message.stageExclusions) : undefined;
      const lastAttemptFilter =
        message.lastAttemptFilter !== undefined
          ? sanitizeLastAttemptFilter(message.lastAttemptFilter)
          : undefined;
      const hasAnyStage =
        (Array.isArray(excludedStages) && excludedStages.length > 0) ||
        Boolean(stageExclusions && (stageExclusions.dead || stageExclusions.delivered || stageExclusions.snoozed)) ||
        Boolean(lastAttemptFilter);
      // Always allow empty-exclusion cleanup ([], null) so disabling Stage Filter or managed policy can tear down active hooks.
      if (settings.disableFilterPresets && hasAnyStage) {
        return { ok: false, error: 'Stage filters are disabled by your organization.' };
      }
      if (!settings.enableStageFilter && hasAnyStage) {
        return { ok: false, error: 'Stage filter is disabled in extension Tools.' };
      }
      const results = await chrome.scripting.executeScript({
        target: { tabId: sender.tab.id, frameIds: [0] },
        world: 'MAIN',
        func: executeDriveCentricRequest,
        args: [
          {
            action: 'set-stage-exclusions',
            viewType: message.viewType === 'appointments' ? 'appointments' : 'leads',
            ...(excludedStages !== undefined ? { excludedStages } : {}),
            ...(stageExclusions !== undefined ? { stageExclusions } : {}),
            ...(lastAttemptFilter !== undefined ? { lastAttemptFilter } : {}),
            refresh: message.refresh !== false
          }
        ]
      });
      const result = results?.[0]?.result;
      if (!result || result.status !== 'ready') {
        return { ok: false, error: result?.detail || 'Leads Smart List unavailable.' };
      }
      return { ok: true, result };
    })()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
  }

  if (message.type === 'DC_APPLY_PIPELINE_FILTERS') {
    if (!isDriveCentricTopFrameSender(sender)) {
      sendResponse({ ok: false, error: 'Filter presets are only allowed from a DriveCentric top-level tab.' });
      return false;
    }
    (async () => {
      const { settings } = await getEffectiveSettings();
      if (settings.disableFilterPresets) {
        return { ok: false, error: 'Filter presets are disabled by your organization.' };
      }
      if (!settings.enableFilterPresets) {
        return { ok: false, error: 'Filter presets are disabled in extension Tools.' };
      }
      const excludedStages =
        settings.enableStageFilter && message.excludedStages !== undefined
          ? sanitizeExcludedStages(message.excludedStages)
          : undefined;
      const stageExclusions =
        settings.enableStageFilter && message.stageExclusions !== undefined
          ? sanitizeLegacyExclusions(message.stageExclusions)
          : undefined;
      const lastAttemptFilter =
        settings.enableStageFilter && message.lastAttemptFilter !== undefined
          ? sanitizeLastAttemptFilter(message.lastAttemptFilter)
          : undefined;
      const rollingDate = sanitizeRollingDate(message.rollingDate);
      const filters = sanitizePipelineFiltersPayload(message.filters);
      const results = await chrome.scripting.executeScript({
        target: { tabId: sender.tab.id, frameIds: [0] },
        world: 'MAIN',
        func: executeDriveCentricRequest,
        args: [
          {
            action: 'apply-pipeline-filters',
            viewType: message.viewType === 'appointments' ? 'appointments' : 'leads',
            filters,
            rollingDate,
            dateOnly: Boolean(message.dateOnly),
            excludedStages,
            stageExclusions,
            lastAttemptFilter
          }
        ]
      });
      const result = results?.[0]?.result;
      if (!result || result.status !== 'ready') {
        return { ok: false, error: result?.detail || 'Could not apply filters on this view.' };
      }
      return { ok: true, result };
    })()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
  }

  // Tier 1: Extension popup ONLY for all privileged read/settings/focus actions.
  if (!isPopupSender(sender)) {
    return false;
  }

  if (message.type === 'DC_GET_CURRENT_TARGET') {
    handleGetCurrentTarget()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
  }

  if (message.type === 'DC_LIST_STORES') {
    handleListStores()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
  }

  if (message.type === 'DC_LIST_VISIBLE_LEADS') {
    (async () => {
      const { settings } = await getEffectiveSettings();
      if (settings.disableExport) {
        return { ok: false, error: 'Lead export is disabled by your organization.' };
      }
      return handleListVisibleLeads(null, Boolean(message.collectAll));
    })()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
  }

  if (message.type === 'DC_CHECK_UPDATE') {
    checkForExtensionUpdate(Boolean(message.force))
      .then((updateInfo) => sendResponse({ ok: true, updateInfo }))
      .catch(() => sendResponse({ ok: false, updateInfo: null }));
    return true;
  }

  if (message.type === 'DC_GET_STATUS') {
    (async () => {
      const { settings, lockedKeys } = await getEffectiveSettings();
      const [{ targetTab, allMatchingTabs, windowById }, recentLogs, { dcUpdateCheck = null }] =
        await Promise.all([
          findBestDriveCentricTab(),
          getRecentLogs(),
          chrome.storage.local.get('dcUpdateCheck')
        ]);
      const currentVersion = chrome.runtime.getManifest()?.version || '0.0.0';
      const validUpdateInfo =
        settings.checkForUpdates &&
        dcUpdateCheck &&
        dcUpdateCheck.currentVersion === currentVersion &&
        compareSemver(dcUpdateCheck.latestVersion, currentVersion) > 0
          ? dcUpdateCheck
          : null;
      if (!validUpdateInfo && dcUpdateCheck?.hasUpdate) {
        syncUpdateBadge(false).catch(() => {});
      }
      sendResponse({
        ok: true,
        settings,
        lockedKeys,
        extensionId: chrome.runtime.id,
        targetTabId: targetTab?.id ?? null,
        tabs: allMatchingTabs.map((t) => {
          const winType = windowById.get(t.windowId)?.type || 'normal';
          return {
            id: t.id,
            windowId: t.windowId,
            windowType: winType,
            isInstalledApp: winType === 'app',
            title: t.title || t.url,
            url: t.url,
            active: t.active,
            isTarget: t.id === targetTab?.id
          };
        }),
        recentLogs,
        updateInfo: validUpdateInfo
      });
    })().catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
  }

  if (message.type === 'DC_SAVE_SETTINGS') {
    const runSave = async () => {
      const { settings: current, lockedKeys } = await getEffectiveSettings();
      const locked = new Set(lockedKeys);
      const incoming = message.settings || {};

      const fallbackUrl = locked.has('fallbackUrl')
        ? current.fallbackUrl
        : typeof incoming.fallbackUrl === 'string'
          ? incoming.fallbackUrl.trim()
          : current.fallbackUrl;
      const crmStoreId = locked.has('crmStoreId')
        ? current.crmStoreId
        : typeof incoming.crmStoreId === 'string'
          ? incoming.crmStoreId.trim()
          : current.crmStoreId;
      const modalBehavior = locked.has('modalBehavior')
        ? current.modalBehavior
        : ['auto-close', 'stack', 'block'].includes(incoming.modalBehavior)
          ? incoming.modalBehavior
          : current.modalBehavior || DEFAULT_SETTINGS.modalBehavior;
      const checkForUpdates = locked.has('checkForUpdates')
        ? current.checkForUpdates
        : typeof incoming.checkForUpdates === 'boolean'
          ? incoming.checkForUpdates
          : current.checkForUpdates;
      const enableExport = locked.has('enableExport')
        ? current.enableExport
        : typeof incoming.enableExport === 'boolean'
          ? incoming.enableExport
          : current.enableExport;
      const enableStageFilter = locked.has('enableStageFilter')
        ? current.enableStageFilter
        : typeof incoming.enableStageFilter === 'boolean'
          ? incoming.enableStageFilter
          : current.enableStageFilter;
      const enableFilterPresets = locked.has('enableFilterPresets')
        ? current.enableFilterPresets
        : typeof incoming.enableFilterPresets === 'boolean'
          ? incoming.enableFilterPresets
          : current.enableFilterPresets;

      if (fallbackUrl && !isDriveCentricUrl(fallbackUrl)) {
        return {
          ok: false,
          error: 'Fallback URL must be an https:// DriveCentric URL (e.g. https://core.drivecentric.io/).'
        };
      }

      if (crmStoreId && !normalizeUuid(crmStoreId)) {
        return {
          ok: false,
          error: 'Store GUID guard must be a valid UUID or left blank.'
        };
      }

      await writeStoredUserSettings({
        ...DEFAULT_SETTINGS,
        fallbackUrl,
        crmStoreId: crmStoreId ? normalizeUuid(crmStoreId) : '',
        modalBehavior,
        checkForUpdates,
        enableExport,
        enableStageFilter,
        enableFilterPresets
      });

      if (!checkForUpdates) {
        await chrome.storage.local.remove('dcUpdateCheck').catch(() => {});
        await syncUpdateBadge(false);
      }

      return { ok: true };
    };

    const nextOp = settingsSaveQueue.then(runSave, runSave);
    settingsSaveQueue = nextOp.catch(() => {});
    nextOp
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
  }

  if (message.type === 'DC_FOCUS_TAB' && Number.isInteger(message.tabId)) {
    chrome.tabs
      .get(message.tabId)
      .then(async (tab) => {
        if (!isDriveCentricUrl(tab?.url)) {
          sendResponse({ ok: false, error: 'Target tab is not a DriveCentric tab.' });
          return;
        }
        await focusTabAndWindow(tab);
        sendResponse({ ok: true });
      })
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
  }

  return false;
});

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'dc-export') return;
  if (!isDriveCentricTopFrameSender(port.sender)) {
    try {
      port.disconnect();
    } catch {
      // ignore
    }
    return;
  }

  const tabId = port.sender.tab.id;
  let cancelled = false;
  let started = false;

  const safePost = (payload) => {
    if (cancelled) return false;
    try {
      port.postMessage(payload);
      return true;
    } catch {
      cancelled = true;
      return false;
    }
  };

  port.onDisconnect.addListener(() => {
    cancelled = true;
  });

  const runBatch = async (pages, pageSize, fields) => {
    const results = await chrome.scripting.executeScript({
      target: { tabId, frameIds: [0] },
      world: 'MAIN',
      func: executeDriveCentricRequest,
      args: [
        {
          action: 'export-pages-batch',
          pages,
          pageSize,
          fields
        }
      ]
    });
    return results?.[0]?.result || null;
  };

  port.onMessage.addListener((msg) => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'cancel') {
      cancelled = true;
      return;
    }
    if (msg.type !== 'start' || started) return;
    started = true;

    const fields = Array.isArray(msg.fields) ? msg.fields : null;

    (async () => {
      const { settings } = await getEffectiveSettings();
      if (settings.disableExport) {
        safePost({ type: 'error', error: 'Smart List export is disabled by your organization.' });
        return;
      }

      // 1. Probe first page to determine indexing, actual page size, and target total.
      let probe = await runBatch([1], null, fields);
      if (cancelled) {
        safePost({ type: 'cancelled' });
        return;
      }
      if (!probe || probe.status !== 'ready') {
        safePost({
          type: 'error',
          error: probe?.detail || 'Smart List service unavailable on this view.'
        });
        return;
      }

      let startPage = probe.startPage ?? 1;
      let method = probe.method || 'angular-service';
      let targetTotal = Number(probe.targetTotal || 0);
      let pageSize = Number(probe.effectiveBatchSize || 500);
      let firstCount = Number(probe.pageCounts?.[1] ?? probe.rows?.length ?? 0);

      // Handle 0-based Leads list if page 1 came back empty.
      if (firstCount === 0 && method !== 'angular-appointments') {
        const probe0 = await runBatch([0], pageSize, fields);
        if (cancelled) return;
        if (probe0 && probe0.status === 'ready' && (probe0.rows?.length || 0) > 0) {
          probe = probe0;
          startPage = 0;
          firstCount = Number(probe0.pageCounts?.[0] ?? probe0.rows?.length ?? 0);
          if (!targetTotal && probe0.targetTotal) targetTotal = Number(probe0.targetTotal);
        }
      }

      if (probe.rows?.length) {
        safePost({
          type: 'batch',
          method,
          targetTotal,
          rows: probe.rows
        });
      }

      const actualPageSize = firstCount > 0 ? Math.min(pageSize, firstCount) : pageSize;
      const doneAfterProbe =
        firstCount === 0 ||
        (targetTotal > 0 && firstCount >= targetTotal) ||
        (!targetTotal && firstCount < pageSize);

      if (doneAfterProbe) {
        safePost({ type: 'done', method, targetTotal, failedPagesCount: probe.failedPages?.length || 0 });
        return;
      }

      // 2. Fan out remaining pages in bounded parallel batches (4 pages at a time, adaptive backoff).
      let concurrency = 4;
      const maxPages = targetTotal > 0
        ? Math.min(2000, Math.ceil(targetTotal / Math.max(actualPageSize, 1)) + 2)
        : 500;
      let nextPage = startPage + 1;
      const retryQueue = [];
      const retryAttempts = new Map();
      let failedPagesCount = 0;
      let reachedEnd = false;

      while (!cancelled && (retryQueue.length > 0 || (!reachedEnd && nextPage < startPage + maxPages))) {
        const batchPages = [];
        while (batchPages.length < concurrency && retryQueue.length > 0) {
          batchPages.push(retryQueue.shift());
        }
        while (batchPages.length < concurrency && !reachedEnd && nextPage < startPage + maxPages) {
          batchPages.push(nextPage);
          nextPage += 1;
        }
        if (batchPages.length === 0) break;

        const batchRes = await runBatch(batchPages, pageSize, fields);
        if (cancelled) {
          safePost({ type: 'cancelled', method, targetTotal });
          return;
        }
        if (!batchRes || batchRes.status !== 'ready') {
          failedPagesCount += batchPages.length;
          break;
        }

        if (batchRes.targetTotal && batchRes.targetTotal > targetTotal) {
          targetTotal = Number(batchRes.targetTotal);
        }

        if (batchRes.rows?.length) {
          safePost({
            type: 'batch',
            method,
            targetTotal,
            rows: batchRes.rows
          });
        }

        // Check if any page in the batch was empty or short (signals end of dataset).
        for (const p of batchPages) {
          if (Object.hasOwn(batchRes.pageCounts || {}, p)) {
            const count = Number(batchRes.pageCounts[p]);
            if (count === 0 || (!targetTotal && count < actualPageSize)) {
              reachedEnd = true;
            }
          }
        }

        // Retry failed pages with adaptive concurrency step-down + backoff.
        if (Array.isArray(batchRes.failedPages) && batchRes.failedPages.length > 0) {
          if (batchRes.rateLimited || batchRes.failedPages.length >= 2) {
            concurrency = Math.max(1, Math.floor(concurrency / 2));
          }
          let scheduledRetry = false;
          for (const fail of batchRes.failedPages) {
            const tries = (retryAttempts.get(fail.page) || 0) + 1;
            if (tries <= 2) {
              retryAttempts.set(fail.page, tries);
              retryQueue.push(fail.page);
              scheduledRetry = true;
            } else {
              failedPagesCount += 1;
            }
          }
          if (scheduledRetry) {
            const delayMs = 600 * Math.pow(2, Math.max(0, 4 - concurrency)) + Math.floor(Math.random() * 250);
            await new Promise((r) => setTimeout(r, delayMs));
          }
        }
      }

      if (cancelled) {
        safePost({ type: 'cancelled', method, targetTotal });
      } else {
        safePost({ type: 'done', method, targetTotal, failedPagesCount });
      }
    })().catch((err) => {
      safePost({ type: 'error', error: err?.message || String(err) });
    });
  });
});
