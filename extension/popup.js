import { parseDriveCentricUrl } from './shared/deeplink-parser.js';

const UUID_RE = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

const statusDot = document.getElementById('status-dot');
const versionLabel = document.getElementById('version-label');
const updateLink = document.getElementById('update-link');
const updateLabel = document.getElementById('update-label');
const settingsToggle = document.getElementById('settings-toggle');
const settingsBackBtn = document.getElementById('settings-back-btn');
const mainView = document.getElementById('main-view');
const settingsView = document.getElementById('settings-view');

const openForm = document.getElementById('open-form');
const leadIdInput = document.getElementById('lead-id-input');
const openBtn = document.getElementById('open-btn');
const feedbackBanner = document.getElementById('feedback-banner');

const destSingle = document.getElementById('destination-single');
const destIcon = document.getElementById('dest-icon');
const destTitle = document.getElementById('dest-title');
const destTag = document.getElementById('dest-tag');
const destSubtitle = document.getElementById('dest-subtitle');
const destActionBtn = document.getElementById('dest-action-btn');

const destMulti = document.getElementById('destination-multi');
const tabsDisclosureBtn = document.getElementById('tabs-disclosure-btn');
const tabsDisclosurePanel = document.getElementById('tabs-disclosure-panel');
const multiDestTitle = document.getElementById('multi-dest-title');
const multiDestCount = document.getElementById('multi-dest-count');
const multiDestSubtitle = document.getElementById('multi-dest-subtitle');
const tabsList = document.getElementById('tabs-list');

const toolsDisclosureBtn = document.getElementById('tools-disclosure-btn');
const toolsDisclosurePanel = document.getElementById('tools-disclosure-panel');
const toggleExportEl = document.getElementById('toggle-export');
const toggleStageFilterEl = document.getElementById('toggle-stage-filter');
const toggleFilterPresetsEl = document.getElementById('toggle-filter-presets');
const exportLeadsBtn = document.getElementById('export-leads-btn');
const inspectLeadBtn = document.getElementById('inspect-lead-btn');
const listStoresBtn = document.getElementById('list-stores-btn');
const copyLauncherBtn = document.getElementById('copy-launcher-btn');
const copyLauncherLabel = document.getElementById('copy-launcher-label');
const toolsOutput = document.getElementById('tools-output');

const activityDisclosureBtn = document.getElementById('activity-disclosure-btn');
const activityDisclosurePanel = document.getElementById('activity-disclosure-panel');
const activityCount = document.getElementById('activity-count');
const activityList = document.getElementById('activity-list');

const settingsForm = document.getElementById('settings-form');
const modalBehaviorEl = document.getElementById('modal-behavior');
const fallbackUrlEl = document.getElementById('fallback-url');
const storeIdEl = document.getElementById('store-id');
const checkUpdatesEl = document.getElementById('check-updates');
const managedPolicyNote = document.getElementById('managed-policy-note');
const saveSettingsLabel = document.getElementById('save-settings-label');
const settingsFeedback = document.getElementById('settings-feedback');

let currentExtensionId = '';
let currentStatus = null;
let isSubmitting = false;
let inputVersion = 0;
let copyResetTimer = null;
let saveResetTimer = null;
let currentDestAction = null;

export function parseLeadInput(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const parsed = parseDriveCentricUrl(trimmed);
  if (parsed?.leadId) {
    if (!UUID_RE.test(parsed.leadId)) return null;
    if (parsed.storeId && !UUID_RE.test(parsed.storeId)) return null;
    return {
      leadId: parsed.leadId.toLowerCase(),
      storeId: parsed.storeId ? parsed.storeId.toLowerCase() : '',
      url: parsed.raw
    };
  }

  if (UUID_RE.test(trimmed)) {
    return {
      leadId: trimmed.toLowerCase(),
      storeId: '',
      url: `drivecentric://lead/${trimmed.toLowerCase()}`
    };
  }

  return null;
}

function isDriveCentricUrl(value) {
  if (!value || typeof value !== 'string') return false;
  try {
    const u = new URL(value.trim());
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return (
      host === 'core.drivecentric.io' ||
      host.endsWith('.drivecentric.io') ||
      host.endsWith('.drivecentric.com')
    );
  } catch {
    return false;
  }
}

function formatHost(url) {
  try {
    const u = new URL(url);
    return u.host + (u.pathname !== '/' ? u.pathname : '');
  } catch {
    return url || '';
  }
}

function hasValidDestination() {
  if (!currentStatus) return false;
  if (Array.isArray(currentStatus.tabs) && currentStatus.tabs.length > 0) return true;
  return isDriveCentricUrl(currentStatus.settings?.fallbackUrl);
}

function setFeedback(message, tone = 'info') {
  feedbackBanner.textContent = message || '';
  if (message) {
    feedbackBanner.dataset.tone = tone;
  } else {
    delete feedbackBanner.dataset.tone;
  }
}

function appendKeyValueLine(container, label, codeValue) {
  const row = document.createElement('div');
  const strong = document.createElement('strong');
  strong.textContent = `${label}: `;
  const code = document.createElement('code');
  code.textContent = codeValue;
  row.append(strong, code);
  container.appendChild(row);
}

function updateOpenButtonState() {
  const parsed = parseLeadInput(leadIdInput.value);
  openBtn.disabled = isSubmitting || !parsed || !hasValidDestination();
}

function setDisclosure(button, panel, open) {
  button.setAttribute('aria-expanded', open ? 'true' : 'false');
  panel.classList.toggle('is-open', open);
  panel.inert = !open;
}

function bindDisclosure(button, panel) {
  button.addEventListener('click', () => {
    const isOpen = button.getAttribute('aria-expanded') === 'true';
    setDisclosure(button, panel, !isOpen);
  });
}

function setSettingsOpen(open, restoreFocus = false) {
  settingsToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  mainView.hidden = open;
  settingsView.hidden = !open;
  settingsFeedback.textContent = '';

  if (open) {
    const firstEnabled = [modalBehaviorEl, fallbackUrlEl, storeIdEl, checkUpdatesEl].find(
      (el) => el && !el.disabled
    );
    (firstEnabled || settingsBackBtn).focus();
  } else if (restoreFocus) {
    settingsToggle.focus();
  }
}

function renderDestination(status) {
  const tabs = status?.tabs || [];
  const fallbackUrl = status?.settings?.fallbackUrl || '';

  destSingle.hidden = true;
  destMulti.hidden = true;
  destTag.hidden = true;
  destActionBtn.hidden = true;
  currentDestAction = null;

  if (tabs.length === 1) {
    const tab = tabs[0];
    statusDot.dataset.state = 'connected';
    statusDot.setAttribute(
      'aria-label',
      tab.isInstalledApp ? 'DriveCentric app window detected' : 'DriveCentric tab detected'
    );

    destIcon.textContent = '✓';
    destIcon.dataset.tone = 'connected';
    destTitle.textContent = tab.title || 'DriveCentric';
    destSubtitle.textContent = formatHost(tab.url);

    if (tab.isInstalledApp) {
      destTag.textContent = 'PWA';
      destTag.hidden = false;
    }

    destActionBtn.textContent = 'Focus';
    destActionBtn.hidden = false;
    currentDestAction = () => {
      chrome.runtime.sendMessage({ type: 'DC_FOCUS_TAB', tabId: tab.id }).catch(() => {});
    };
    destSingle.hidden = false;
    return;
  }

  if (tabs.length > 1) {
    const target = tabs.find((t) => t.isTarget) || tabs[0];
    statusDot.dataset.state = 'connected';
    statusDot.setAttribute('aria-label', `${tabs.length} DriveCentric tabs detected`);

    multiDestTitle.textContent = target.title || 'DriveCentric';
    multiDestCount.textContent = `${tabs.length} tabs`;
    multiDestSubtitle.textContent = `${target.isInstalledApp ? 'PWA · ' : ''}${formatHost(target.url)}`;

    tabsList.textContent = '';
    for (const tab of tabs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sub-row';
      btn.title = tab.url;

      const main = document.createElement('span');
      main.className = 'sub-row-main';
      const title = document.createElement('span');
      title.className = 'sub-row-title';
      title.textContent = tab.title || formatHost(tab.url);
      main.appendChild(title);

      const meta = document.createElement('span');
      meta.className = 'sub-row-meta';
      const labels = [];
      if (tab.isInstalledApp) labels.push('PWA');
      if (tab.isTarget) labels.push('Target');
      else if (tab.active) labels.push('Active');
      meta.textContent = labels.join(' · ') || 'Open';

      btn.append(main, meta);
      btn.addEventListener('click', () => {
        chrome.runtime.sendMessage({ type: 'DC_FOCUS_TAB', tabId: tab.id }).catch(() => {});
      });
      tabsList.appendChild(btn);
    }

    destMulti.hidden = false;
    return;
  }

  if (isDriveCentricUrl(fallbackUrl)) {
    statusDot.dataset.state = 'fallback';
    statusDot.setAttribute('aria-label', 'No DriveCentric tab open; will open fallback URL');

    destIcon.textContent = '↗';
    destIcon.dataset.tone = 'warn';
    destTitle.textContent = 'Opens in a new tab';
    destSubtitle.textContent = formatHost(fallbackUrl);
    destActionBtn.textContent = 'Settings';
    destActionBtn.hidden = false;
    currentDestAction = () => setSettingsOpen(true);
    destSingle.hidden = false;
    return;
  }

  statusDot.dataset.state = 'blocked';
  statusDot.setAttribute('aria-label', 'No DriveCentric tab or fallback URL configured');

  destIcon.textContent = '!';
  destIcon.dataset.tone = 'error';
  destTitle.textContent = 'No destination available';
  destSubtitle.textContent = 'Choose a DriveCentric fallback URL in Settings.';
  destActionBtn.textContent = 'Settings';
  destActionBtn.hidden = false;
  currentDestAction = () => setSettingsOpen(true);
  destSingle.hidden = false;
}

function renderActivity(logs) {
  const items = Array.isArray(logs) ? logs.slice(0, 8) : [];
  if (items.length > 0) {
    activityCount.textContent = String(items.length);
    activityCount.hidden = false;
  } else {
    activityCount.hidden = true;
  }

  activityList.textContent = '';
  if (items.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-row';
    empty.textContent = 'No leads opened yet.';
    activityList.appendChild(empty);
    return;
  }

  for (const log of items) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sub-row';
    btn.title = `Fill ${log.leadId}`;

    const main = document.createElement('span');
    main.className = 'sub-row-main';
    const title = document.createElement('span');
    title.className = 'sub-row-title mono';
    title.textContent = log.leadId;
    main.appendChild(title);

    const meta = document.createElement('span');
    meta.className = 'sub-row-meta';
    const time = log.timestamp
      ? new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '';
    meta.textContent = `${log.bridgeStatus || log.action || 'opened'}${time ? ` · ${time}` : ''}`;

    btn.append(main, meta);
    btn.addEventListener('click', () => {
      inputVersion += 1;
      leadIdInput.value = log.leadId;
      setFeedback('');
      updateOpenButtonState();
      leadIdInput.focus();
    });
    activityList.appendChild(btn);
  }
}

async function refreshStatus() {
  try {
    const res = await chrome.runtime.sendMessage({ type: 'DC_GET_STATUS' });
    if (!res?.ok) {
      statusDot.dataset.state = 'error';
      statusDot.setAttribute('aria-label', 'Could not read extension state');
      setFeedback(res?.error || 'Could not read extension state.', 'error');
      return;
    }

    currentStatus = res;
    currentExtensionId = res.extensionId || chrome.runtime.id || '';

    const { settings, recentLogs, lockedKeys = [] } = res;
    const locked = new Set(Array.isArray(lockedKeys) ? lockedKeys : []);
    fallbackUrlEl.value = settings?.fallbackUrl || '';
    storeIdEl.value = settings?.crmStoreId || '';
    modalBehaviorEl.value = settings?.modalBehavior || 'auto-close';
    if (checkUpdatesEl) {
      checkUpdatesEl.checked = settings?.checkForUpdates !== false;
      checkUpdatesEl.disabled = locked.has('checkForUpdates');
    }
    fallbackUrlEl.disabled = locked.has('fallbackUrl');
    storeIdEl.disabled = locked.has('crmStoreId');
    modalBehaviorEl.disabled = locked.has('modalBehavior');
    if (managedPolicyNote) {
      managedPolicyNote.hidden = locked.size === 0;
    }
    if (exportLeadsBtn) {
      exportLeadsBtn.hidden = Boolean(settings?.disableExport);
    }
    if (toggleExportEl) {
      toggleExportEl.checked = Boolean(settings?.enableExport && !settings?.disableExport);
      toggleExportEl.disabled = locked.has('enableExport') || Boolean(settings?.disableExport);
      toggleExportEl.closest('.toggle-row')?.classList.toggle('is-locked', toggleExportEl.disabled);
    }
    if (toggleStageFilterEl) {
      toggleStageFilterEl.checked = Boolean(settings?.enableStageFilter && !settings?.disableFilterPresets);
      toggleStageFilterEl.disabled = locked.has('enableStageFilter') || Boolean(settings?.disableFilterPresets);
      toggleStageFilterEl.closest('.toggle-row')?.classList.toggle('is-locked', toggleStageFilterEl.disabled);
    }
    if (toggleFilterPresetsEl) {
      toggleFilterPresetsEl.checked = Boolean(settings?.enableFilterPresets && !settings?.disableFilterPresets);
      toggleFilterPresetsEl.disabled = locked.has('enableFilterPresets') || Boolean(settings?.disableFilterPresets);
      toggleFilterPresetsEl.closest('.toggle-row')?.classList.toggle('is-locked', toggleFilterPresetsEl.disabled);
    }

    renderDestination(res);
    renderActivity(recentLogs);
    renderUpdateNotice(res.updateInfo);
    updateOpenButtonState();
  } catch {
    statusDot.dataset.state = 'error';
    statusDot.setAttribute('aria-label', 'Could not reach extension background');
    setFeedback('Could not read extension state. Reload the extension and try again.', 'error');
  }
}

async function handleOpenSubmit(event) {
  event.preventDefault();
  if (isSubmitting) return;

  const parsed = parseLeadInput(leadIdInput.value);
  if (!parsed || !hasValidDestination()) return;

  isSubmitting = true;
  updateOpenButtonState();
  const submittedVersion = inputVersion;
  setFeedback('Opening lead in DriveCentric...', 'info');

  try {
    const res = await chrome.runtime.sendMessage({
      type: 'DC_HANDLE_DEEPLINK',
      leadId: parsed.leadId,
      storeId: parsed.storeId,
      url: parsed.url,
      source: 'popup'
    });

    if (res?.ok) {
      const label =
        res.status === 'already-open'
          ? 'Lead is already open in DriveCentric.'
          : 'Opened lead in DriveCentric.';
      setFeedback(label, 'success');
      if (inputVersion === submittedVersion) {
        leadIdInput.value = '';
      }
      await refreshStatus();
    } else {
      const reason = res?.status || res?.error || 'Could not open lead.';
      const recovery =
        reason === 'close-current-lead'
          ? 'Close the open modal in DriveCentric or switch Modal Mode to Auto-close in Settings.'
          : reason === 'wrong-store'
            ? 'Active DriveCentric store does not match the Store GUID. Update Store GUID in Settings.'
            : reason === 'sign-in-required'
              ? 'Sign in to DriveCentric in the opened tab, then retry. Your lead ID was kept so you can retry.'
              : `${res?.error || reason} Your lead ID was kept so you can retry.`;
      setFeedback(recovery, 'error');
    }
  } catch (err) {
    setFeedback(`${err?.message || 'Failed to open lead.'} Your lead ID was kept so you can retry.`, 'error');
  } finally {
    isSubmitting = false;
    updateOpenButtonState();
  }
}

// Event bindings
bindDisclosure(tabsDisclosureBtn, tabsDisclosurePanel);
bindDisclosure(toolsDisclosureBtn, toolsDisclosurePanel);
bindDisclosure(activityDisclosureBtn, activityDisclosurePanel);

destActionBtn.addEventListener('click', () => {
  if (typeof currentDestAction === 'function') currentDestAction();
});

settingsToggle.addEventListener('click', () => {
  const isOpen = settingsToggle.getAttribute('aria-expanded') === 'true';
  setSettingsOpen(!isOpen, true);
});

settingsBackBtn.addEventListener('click', () => setSettingsOpen(false, true));

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !settingsView.hidden) {
    event.preventDefault();
    setSettingsOpen(false, true);
  }
});

leadIdInput.addEventListener('input', () => {
  inputVersion += 1;
  if (feedbackBanner.dataset.tone === 'error') {
    setFeedback('');
  }
  updateOpenButtonState();
});

openForm.addEventListener('submit', handleOpenSubmit);

function csvEscape(value) {
  let str = String(value ?? '');
  if ((/^[\t\r ]*[=+\-@|]/.test(str) || /^[\t\r]/.test(str)) && !/^-?\d+(\.\d+)?$/.test(str.trim())) {
    str = `'${str}`;
  }
  return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function makeMiniActionButton(label, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'row-action-btn';
  btn.style.minBlockSize = '28px';
  btn.style.padding = '0 8px';
  btn.style.fontSize = '11px';
  btn.textContent = label;
  btn.addEventListener('click', () => onClick(btn));
  return btn;
}

exportLeadsBtn.addEventListener('click', async () => {
  toolsOutput.textContent = 'Reading visible lead IDs from active DriveCentric tab...';
  try {
    const res = await chrome.runtime.sendMessage({ type: 'DC_LIST_VISIBLE_LEADS' });
    if (!res?.ok) {
      toolsOutput.textContent = res?.error || 'Could not read visible leads.';
      return;
    }
    const r = res.result;
    if (r?.status !== 'ready') {
      toolsOutput.textContent = `Status: ${r?.status || 'unavailable'}${r?.detail ? ` (${r.detail})` : ''}`;
      return;
    }

    const leads = Array.isArray(r.leads) ? r.leads : [];
    toolsOutput.textContent = '';

    if (leads.length === 0) {
      toolsOutput.textContent = 'No leads found in the current view. Open a Leads or Smart List view first.';
      return;
    }

    const fallbackStoreGuid = r.activeStoreId || currentStatus?.settings?.crmStoreId || '';
    const enriched = leads.map((l) => {
      const storeGuid = l.storeGuid || fallbackStoreGuid;
      const storeParam = storeGuid ? `?storeId=${encodeURIComponent(storeGuid)}` : '';
      return {
        ...l,
        storeGuid,
        deeplink: `drivecentric://lead/${l.customerId}${storeParam}`
      };
    });

    const head = document.createElement('div');
    head.className = 'tools-output-head';
    const countEl = document.createElement('strong');
    countEl.textContent = `${enriched.length} lead ID${enriched.length === 1 ? '' : 's'} found`;
    head.appendChild(countEl);
    toolsOutput.appendChild(head);

    const actions = document.createElement('div');
    actions.style.display = 'flex';
    actions.style.flexWrap = 'wrap';
    actions.style.gap = '4px';
    actions.style.marginBottom = '6px';

    actions.append(
      makeMiniActionButton('Copy IDs', async (btn) => {
        try {
          await navigator.clipboard.writeText(enriched.map((l) => l.customerId).join('\n'));
          btn.textContent = 'Copied';
          setTimeout(() => {
            btn.textContent = 'Copy IDs';
          }, 1800);
        } catch {
          btn.textContent = 'Copy failed';
        }
      }),
      makeMiniActionButton('Copy links', async (btn) => {
        try {
          await navigator.clipboard.writeText(enriched.map((l) => l.deeplink).join('\n'));
          btn.textContent = 'Copied';
          setTimeout(() => {
            btn.textContent = 'Copy links';
          }, 1800);
        } catch {
          btn.textContent = 'Copy failed';
        }
      }),
      makeMiniActionButton('Download CSV', (btn) => {
        const header = 'customerId,storeGuid,deeplink,stage,source,created';
        const lines = enriched.map((l) =>
          [l.customerId, l.storeGuid, l.deeplink, l.stage, l.source, l.created].map(csvEscape).join(',')
        );
        const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const now = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        const ts = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
        a.download = `drivecentric-lead-ids-${ts}.csv`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        btn.textContent = 'Downloaded';
        setTimeout(() => {
          btn.textContent = 'Download CSV';
        }, 1800);
      })
    );
    toolsOutput.appendChild(actions);

    const preview = document.createElement('div');
    preview.style.fontSize = '11px';
    const sample = enriched.slice(0, 3);
    for (const item of sample) {
      const line = document.createElement('div');
      const code = document.createElement('code');
      code.textContent = item.customerId;
      line.appendChild(code);
      if (item.stage) {
        line.appendChild(document.createTextNode(` · ${item.stage}`));
      }
      preview.appendChild(line);
    }
    if (enriched.length > 3) {
      const more = document.createElement('div');
      more.textContent = `+ ${enriched.length - 3} more`;
      preview.appendChild(more);
    }
    toolsOutput.appendChild(preview);
  } catch (err) {
    toolsOutput.textContent = err?.message || 'Could not read visible leads.';
  }
});

inspectLeadBtn.addEventListener('click', async () => {
  toolsOutput.textContent = 'Inspecting active DriveCentric tab...';
  try {
    const res = await chrome.runtime.sendMessage({ type: 'DC_GET_CURRENT_TARGET' });
    if (!res?.ok) {
      toolsOutput.textContent = res?.error || 'Inspection failed.';
      return;
    }
    const r = res.result;
    if (r?.status === 'ready' && r.target) {
      toolsOutput.textContent = '';
      appendKeyValueLine(toolsOutput, 'customerId', String(r.target.customerId || ''));
      appendKeyValueLine(toolsOutput, 'crmStoreId', String(r.target.crmStoreId || ''));
    } else {
      toolsOutput.textContent = `Status: ${r?.status || 'no-current-lead'}${r?.crmStoreId ? ` · store ${r.crmStoreId}` : ''}`;
    }
  } catch (err) {
    toolsOutput.textContent = err?.message || 'Inspection failed.';
  }
});

listStoresBtn.addEventListener('click', async () => {
  toolsOutput.textContent = 'Reading DriveCentric stores...';
  try {
    const res = await chrome.runtime.sendMessage({ type: 'DC_LIST_STORES' });
    if (!res?.ok) {
      toolsOutput.textContent = res?.error || 'Could not read stores.';
      return;
    }
    const r = res.result;
    if (r?.status !== 'ready') {
      toolsOutput.textContent = `Status: ${r?.status || 'unavailable'}${r?.detail ? ` (${r.detail})` : ''}`;
      return;
    }
    const stores = Array.isArray(r.stores) ? r.stores : [];
    toolsOutput.textContent = '';

    if (stores.length === 0) {
      appendKeyValueLine(toolsOutput, 'Active Store GUID', String(r.activeStoreId || ''));
      return;
    }

    const head = document.createElement('div');
    head.className = 'tools-output-head';
    const heading = document.createElement('strong');
    heading.textContent = `${stores.length} store(s)`;
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'row-action-btn';
    copyBtn.style.minBlockSize = '28px';
    copyBtn.style.padding = '0 8px';
    copyBtn.style.fontSize = '11px';
    copyBtn.textContent = 'Copy JSON';
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(JSON.stringify(stores, null, 2));
        copyBtn.textContent = 'Copied';
        setTimeout(() => {
          copyBtn.textContent = 'Copy JSON';
        }, 1800);
      } catch {
        copyBtn.textContent = 'Copy failed';
      }
    });
    head.append(heading, copyBtn);
    toolsOutput.appendChild(head);

    for (const s of stores) {
      const row = document.createElement('div');
      row.style.marginTop = '4px';
      const title = document.createElement('strong');
      title.textContent = `${s.isActive ? '● ' : ''}${String(s.name || 'Store')}`;
      const br = document.createElement('br');
      const code = document.createElement('code');
      code.textContent = String(s.guid || '');
      row.append(title, br, code);
      toolsOutput.appendChild(row);
    }
  } catch (err) {
    toolsOutput.textContent = err?.message || 'Could not read stores.';
  }
});

copyLauncherBtn.addEventListener('click', async () => {
  const id = currentExtensionId || chrome.runtime?.id || 'EXTENSION_ID';
  const parsed = parseLeadInput(leadIdInput.value);
  const sampleLead = parsed?.leadId || '11111111-1111-4111-8111-111111111111';
  const effectiveStore = parsed?.storeId || currentStatus?.settings?.crmStoreId || '';
  const storeParam = effectiveStore ? `&storeId=${encodeURIComponent(effectiveStore)}` : '';
  const sample = `chrome-extension://${id}/launcher.html?leadId=${encodeURIComponent(sampleLead)}${storeParam}`;
  try {
    await navigator.clipboard.writeText(sample);
    copyLauncherLabel.textContent = 'Launcher URL copied';
    clearTimeout(copyResetTimer);
    copyResetTimer = setTimeout(() => {
      copyLauncherLabel.textContent = 'Copy launcher URL';
    }, 1800);
  } catch {
    toolsOutput.textContent = '';
    appendKeyValueLine(toolsOutput, 'Launcher URL', sample);
  }
});

const featureToggles = [
  [toggleExportEl, 'enableExport', 'Smart List Export'],
  [toggleStageFilterEl, 'enableStageFilter', 'Stage Filter'],
  [toggleFilterPresetsEl, 'enableFilterPresets', 'Filter Presets']
];

for (const [el, key, label] of featureToggles) {
  if (!el) continue;
  el.addEventListener('change', async () => {
    const nextVal = el.checked;
    el.disabled = true;
    try {
      const res = await chrome.runtime.sendMessage({
        type: 'DC_SAVE_SETTINGS',
        settings: { [key]: nextVal }
      });
      if (res?.ok) {
        toolsOutput.textContent = `${label} ${nextVal ? 'enabled' : 'disabled'}.`;
        await refreshStatus();
      } else {
        el.checked = !nextVal;
        el.disabled = false;
        toolsOutput.textContent = res?.error || `Could not update ${label}.`;
      }
    } catch {
      el.checked = !nextVal;
      el.disabled = false;
      toolsOutput.textContent = `Could not update ${label}.`;
    }
  });
}

settingsForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  settingsFeedback.textContent = '';
  try {
    const res = await chrome.runtime.sendMessage({
      type: 'DC_SAVE_SETTINGS',
      settings: {
        fallbackUrl: fallbackUrlEl.value.trim(),
        crmStoreId: storeIdEl.value.trim(),
        modalBehavior: modalBehaviorEl.value || 'auto-close',
        checkForUpdates: checkUpdatesEl ? checkUpdatesEl.checked : true
      }
    });
    if (res?.ok) {
      saveSettingsLabel.textContent = 'Saved';
      clearTimeout(saveResetTimer);
      saveResetTimer = setTimeout(() => {
        saveSettingsLabel.textContent = 'Save settings';
      }, 1800);
      await refreshStatus();
    } else {
      settingsFeedback.textContent = res?.error || 'Could not save settings.';
      settingsFeedback.dataset.tone = 'error';
    }
  } catch (err) {
    settingsFeedback.textContent = err?.message || 'Could not save settings.';
    settingsFeedback.dataset.tone = 'error';
  }
});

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

function renderUpdateNotice(updateInfo) {
  if (!updateLink || !updateLabel) return;
  const url = updateInfo?.releaseUrl || updateInfo?.downloadUrl || '';
  if (updateInfo?.hasUpdate && isValidGitHubReleaseUrl(url)) {
    updateLink.href = url;
    updateLabel.textContent = `${updateInfo.latestTag || 'Update'} ↓`;
    updateLink.title = `View ${updateInfo.latestTag || 'latest release'} on GitHub`;
    updateLink.hidden = false;
  } else {
    updateLink.hidden = true;
  }
}

// Initialize version from manifest when available
try {
  const manifest = chrome.runtime?.getManifest?.();
  if (manifest?.version) {
    versionLabel.textContent = `v${manifest.version}`;
  }
} catch {
  // ignore outside extension context
}

refreshStatus();
chrome.runtime
  ?.sendMessage?.({ type: 'DC_CHECK_UPDATE' })
  .then((res) => {
    if (res?.ok && res.updateInfo) renderUpdateNotice(res.updateInfo);
  })
  .catch(() => {});
