import { parseDriveCentricUrl } from './shared/deeplink-parser.js';
import { executeDriveCentricRequest } from './shared/drivecentric-main-opener.js';

export const DEFAULT_SETTINGS = {
  // Fallback URL when no DriveCentric tab or PWA window is currently open.
  fallbackUrl: 'https://core.drivecentric.io/',
  // Optional store GUID guard; leave blank to use whichever store is signed in.
  crmStoreId: '',
  // How to handle an already-open DriveCentric lead modal: 'auto-close' | 'stack' | 'block'
  modalBehavior: 'auto-close'
};

const RECENT_LOG_LIMIT = 12;

async function getSettings() {
  const { dcSettings } = await chrome.storage.local.get('dcSettings');
  return { ...DEFAULT_SETTINGS, ...(dcSettings || {}) };
}

async function appendLog(entry) {
  const { dcRecentLogs = [] } = await chrome.storage.local.get('dcRecentLogs');
  const next = [
    {
      ...entry,
      timestamp: new Date().toISOString()
    },
    ...dcRecentLogs
  ].slice(0, RECENT_LOG_LIMIT);
  await chrome.storage.local.set({ dcRecentLogs: next });
}

function isDriveCentricUrl(url) {
  if (!url) return false;
  return /^https:\/\/([a-z0-9-]+\.)?drivecentric\.(io|com)(\/|$)/i.test(url);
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
    const isInstalledApp = winType === 'app' || winType === 'popup';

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

async function openLeadInDriveCentric(tabId, { customerId, crmStoreId, modalBehavior }) {
  await showToastInTab(tabId, `Opening DriveCentric lead ${customerId.slice(0, 8)}...`, 'info');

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

  const result = results?.[0]?.result || { status: 'failed' };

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
    unavailable: {
      text: `DriveCentric Angular opener unavailable${result.detail ? ` (${result.detail})` : ''}.`,
      tone: 'warn'
    },
    'invalid-request': {
      text: `Invalid lead UUID: ${customerId}`,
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
  const normalizedLeadId = (leadId || parsed?.leadId || '').trim();
  if (!normalizedLeadId) {
    return { ok: false, error: 'Could not extract a valid leadId.' };
  }

  const settings = await getSettings();
  const effectiveStoreId = (
    storeId ||
    parsed?.storeId ||
    extractOptionalStoreId(rawUrl) ||
    settings.crmStoreId ||
    ''
  )
    .trim()
    .toLowerCase();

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
    if (!settings.fallbackUrl) {
      return { ok: false, error: 'No DriveCentric tab open and no fallback URL configured.' };
    }
    createdNewTab = true;
    chosenTab = await chrome.tabs.create({ url: settings.fallbackUrl, active: true });
    await waitForTabComplete(chosenTab.id);
    chosenTab = await chrome.tabs.get(chosenTab.id);
  }

  const bridgeResponse = await openLeadInDriveCentric(chosenTab.id, {
    customerId: normalizedLeadId,
    crmStoreId: effectiveStoreId,
    modalBehavior: settings.modalBehavior || 'auto-close'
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
    error: ok ? undefined : `DriveCentric returned: ${status}`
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
            isInstalledApp: winType === 'app' || winType === 'popup',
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
    chrome.storage.local
      .set({ dcSettings: { ...DEFAULT_SETTINGS, ...(message.settings || {}) } })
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
