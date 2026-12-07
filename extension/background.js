import { parseDriveCentricUrl } from './shared/deeplink-parser.js';
import { executeDriveCentricRequest } from './shared/drivecentric-main-opener.js';

const UUID_RE = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

export const DEFAULT_SETTINGS = {
  // Fallback URL when no DriveCentric tab or PWA window is currently open.
  fallbackUrl: 'https://core.drivecentric.io/',
  // Optional store GUID guard; leave blank to use whichever store is signed in.
  crmStoreId: '',
  // How to handle an already-open DriveCentric lead modal: 'auto-close' | 'stack' | 'block'
  modalBehavior: 'auto-close'
};

const RECENT_LOG_LIMIT = 12;

function normalizeUuid(value) {
  return typeof value === 'string' && UUID_RE.test(value.trim()) ? value.trim().toLowerCase() : '';
}

function sanitizeSource(source) {
  if (!source || typeof source !== 'string') return 'extension';
  if (source === 'popup' || source === 'launcher' || source === 'extension' || source === 'web') {
    return source;
  }
  try {
    return new URL(source).origin;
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

async function getSettings() {
  const { dcSettings } = await chrome.storage.local.get('dcSettings');
  return { ...DEFAULT_SETTINGS, ...(dcSettings || {}) };
}

async function appendLog(entry) {
  const { dcRecentLogs = [] } = await chrome.storage.local.get('dcRecentLogs');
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
    ...dcRecentLogs
  ].slice(0, RECENT_LOG_LIMIT);
  await chrome.storage.local.set({ dcRecentLogs: next });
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
    chrome.tabs.query({}),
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

async function openLeadInDriveCentric(
  tabId,
  { customerId, crmStoreId, modalBehavior, waitForBootstrap = false }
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

    const results = await chrome.scripting.executeScript({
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

  const toast = toastMap[result.status] || toastMap.failed;
  await showToastInTab(tabId, toast.text, toast.tone);

  return result;
}

async function handleOpenLead({ leadId, storeId, rawUrl, source = 'deeplink' }) {
  const parsed = parseDriveCentricUrl(rawUrl);
  const rawLeadId = (leadId || parsed?.leadId || '').trim();
  const normalizedLeadId = normalizeUuid(rawLeadId);
  if (!normalizedLeadId) {
    return { ok: false, status: 'invalid-request', error: 'Lead ID must be a valid UUID.' };
  }

  const settings = await getSettings();
  // storeId is completely optional when omitted/blank, but fail closed if explicitly supplied and malformed.
  const rawExplicitStore = (storeId || parsed?.storeId || extractOptionalStoreId(rawUrl) || '').trim();
  const rawSettingStore = (settings.crmStoreId || '').trim();
  const rawStoreCandidate = rawExplicitStore || rawSettingStore;
  const effectiveStoreId = rawStoreCandidate ? normalizeUuid(rawStoreCandidate) : '';
  if (rawStoreCandidate && !effectiveStoreId) {
    return {
      ok: false,
      status: 'invalid-request',
      error: 'Store ID must be a valid UUID (or leave it empty).'
    };
  }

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

  const bridgeResponse = await openLeadInDriveCentric(chosenTab.id, {
    customerId: normalizedLeadId,
    crmStoreId: effectiveStoreId,
    modalBehavior: settings.modalBehavior || 'auto-close',
    waitForBootstrap: createdNewTab
  });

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

async function handleListVisibleLeads(
  explicitTabId = null,
  collectAll = false,
  includePii = false,
  fields = null
) {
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
        includePii: Boolean(includePii),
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

chrome.runtime.onInstalled.addListener(async () => {
  try {
    const tabs = await chrome.tabs.query({});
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

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== 'object') return false;

  if (message.type === 'DC_HANDLE_DEEPLINK') {
    handleOpenLead({
      leadId: message.leadId,
      storeId: message.storeId,
      rawUrl: message.url,
      source: message.source || sender?.tab?.url || 'extension'
    })
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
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
    handleListVisibleLeads(null, Boolean(message.collectAll))
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
  }

  if (message.type === 'DC_EXPORT_ALL_PAGE_LEADS') {
    handleListVisibleLeads(
      sender?.tab?.id ?? null,
      true,
      Boolean(message.includePii),
      Array.isArray(message.fields) ? message.fields : null
    )
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
  }

  if (message.type === 'DC_GET_STATUS') {
    (async () => {
      const settings = await getSettings();
      const { targetTab, allMatchingTabs, windowById } = await findBestDriveCentricTab();
      const { dcRecentLogs = [] } = await chrome.storage.local.get('dcRecentLogs');
      sendResponse({
        ok: true,
        settings,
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
        recentLogs: dcRecentLogs
      });
    })().catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
  }

  if (message.type === 'DC_SAVE_SETTINGS') {
    const incoming = message.settings || {};
    const fallbackUrl = typeof incoming.fallbackUrl === 'string' ? incoming.fallbackUrl.trim() : '';
    const crmStoreId = typeof incoming.crmStoreId === 'string' ? incoming.crmStoreId.trim() : '';
    const modalBehavior = ['auto-close', 'stack', 'block'].includes(incoming.modalBehavior)
      ? incoming.modalBehavior
      : DEFAULT_SETTINGS.modalBehavior;

    if (fallbackUrl && !isDriveCentricUrl(fallbackUrl)) {
      sendResponse({
        ok: false,
        error: 'Fallback URL must be an https:// DriveCentric URL (e.g. https://core.drivecentric.io/).'
      });
      return false;
    }

    if (crmStoreId && !normalizeUuid(crmStoreId)) {
      sendResponse({
        ok: false,
        error: 'Store GUID guard must be a valid UUID or left blank.'
      });
      return false;
    }

    chrome.storage.local
      .set({
        dcSettings: {
          ...DEFAULT_SETTINGS,
          fallbackUrl,
          crmStoreId: crmStoreId ? normalizeUuid(crmStoreId) : '',
          modalBehavior
        }
      })
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
  }

  if (message.type === 'DC_FOCUS_TAB' && typeof message.tabId === 'number') {
    chrome.tabs
      .get(message.tabId)
      .then(async (tab) => {
        await focusTabAndWindow(tab);
        sendResponse({ ok: true });
      })
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
  }

  return false;
});
