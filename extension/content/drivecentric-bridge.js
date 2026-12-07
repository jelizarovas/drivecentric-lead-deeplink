(() => {
  if (window.__dcBridgeInstalled) return;
  window.__dcBridgeInstalled = true;

  const EXPORT_GROUP_ID = 'dc-export-lead-ids-group';
  const EXPORT_BTN_ID = 'dc-export-lead-ids-btn';
  const EXPORT_MENU_ID = 'dc-export-fields-menu';
  const STORAGE_KEY = 'dcExportFieldConfigV1';

  const FIELD_CATALOG = [
    { key: 'customerId', label: 'Customer ID', pii: false, defaultEnabled: true },
    { key: 'storeGuid', label: 'Store GUID', pii: false, defaultEnabled: true },
    { key: 'deeplink', label: 'Deeplink URL', pii: false, defaultEnabled: true },
    { key: 'stage', label: 'Current Stage', pii: false, defaultEnabled: true },
    { key: 'source', label: 'Source Description', pii: false, defaultEnabled: true },
    { key: 'created', label: 'Created Date', pii: false, defaultEnabled: true },
    { key: 'vehicle', label: 'Vehicle', pii: false, defaultEnabled: false },
    { key: 'stockNumber', label: 'Stock No.', pii: false, defaultEnabled: false },
    { key: 'salesRep', label: 'Deal Sales 1', pii: false, defaultEnabled: false },
    { key: 'lastAttempt', label: 'Last Attempt', pii: false, defaultEnabled: false },
    { key: 'phoneCount', label: 'Phone Count', pii: false, defaultEnabled: false },
    { key: 'textCount', label: 'Text Count', pii: false, defaultEnabled: false },
    { key: 'videoCount', label: 'Video Count', pii: false, defaultEnabled: false },
    { key: 'customerName', label: 'Customer Name', pii: true, defaultEnabled: false },
    { key: 'customerPhone', label: 'Phone', pii: true, defaultEnabled: false },
    { key: 'customerEmail', label: 'Email', pii: true, defaultEnabled: false },
    { key: 'customerCity', label: 'City', pii: true, defaultEnabled: false },
    { key: 'customerAddress', label: 'Address', pii: true, defaultEnabled: false }
  ];

  const FIELD_BY_KEY = new Map(FIELD_CATALOG.map((f) => [f.key, f]));

  function getDefaultConfig() {
    return {
      disablePii: true,
      columns: FIELD_CATALOG.map((f) => ({ key: f.key, enabled: f.defaultEnabled }))
    };
  }

  function normalizeConfig(saved) {
    if (!saved || typeof saved !== 'object') return getDefaultConfig();
    const disablePii = saved.disablePii !== false;
    const seen = new Set();
    const cols = [];

    if (Array.isArray(saved.columns)) {
      for (const item of saved.columns) {
        if (!item || typeof item.key !== 'string' || !FIELD_BY_KEY.has(item.key) || seen.has(item.key)) {
          continue;
        }
        seen.add(item.key);
        const meta = FIELD_BY_KEY.get(item.key);
        cols.push({
          key: item.key,
          enabled: disablePii && meta.pii ? false : Boolean(item.enabled)
        });
      }
    }

    for (const f of FIELD_CATALOG) {
      if (!seen.has(f.key)) {
        cols.push({
          key: f.key,
          enabled: disablePii && f.pii ? false : f.defaultEnabled
        });
      }
    }

    return { disablePii, columns: cols };
  }

  let exportConfig = getDefaultConfig();

  async function loadConfig() {
    try {
      const data = await chrome.storage.local.get(STORAGE_KEY);
      exportConfig = normalizeConfig(data?.[STORAGE_KEY]);
    } catch {
      exportConfig = getDefaultConfig();
    }
  }

  async function saveConfig() {
    try {
      await chrome.storage.local.set({ [STORAGE_KEY]: exportConfig });
    } catch {
      // ignore storage errors
    }
  }

  function showBanner(message, tone = 'info') {
    const existing = document.getElementById('dc-bridge-banner');
    if (existing) existing.remove();

    const colors = {
      info: { bg: '#0f172a', border: '#38bdf8' },
      success: { bg: '#064e3b', border: '#34d399' },
      warn: { bg: '#78350f', border: '#fbbf24' }
    };
    const palette = colors[tone] || colors.info;

    const el = document.createElement('div');
    el.id = 'dc-bridge-banner';
    el.textContent = message;
    Object.assign(el.style, {
      position: 'fixed',
      top: '16px',
      right: '16px',
      zIndex: '2147483647',
      padding: '11px 16px',
      borderRadius: '10px',
      background: palette.bg,
      color: '#f8fafc',
      border: `1px solid ${palette.border}`,
      fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
      fontSize: '13px',
      fontWeight: '600',
      boxShadow: '0 12px 28px rgba(0, 0, 0, 0.3)',
      transition: 'opacity 200ms ease'
    });

    (document.body || document.documentElement).appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 240);
    }, 3600);
  }

  function csvEscape(value) {
    const str = String(value ?? '');
    return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  }

  function findLeadsHeaderAnchor() {
    const exact = document.querySelector(
      'drc-smart-header .smart-list-header drc-action-list-v2 .action-list > drc-button-v2.action-list__button'
    );
    if (exact && exact.parentElement) return exact;

    const fallbackActionList = document.querySelector(
      'drc-smart-header .smart-list-header .action-list > button, drc-smart-header .smart-list-header drc-action-list-v2'
    );
    if (fallbackActionList && fallbackActionList.parentElement) return fallbackActionList;

    return null;
  }

  function getActiveColumns() {
    return exportConfig.columns.filter((c) => {
      const meta = FIELD_BY_KEY.get(c.key);
      if (!meta) return false;
      if (exportConfig.disablePii && meta.pii) return false;
      return c.enabled;
    });
  }

  async function handleExportClick(btn) {
    if (btn.disabled) return;
    const activeColumns = getActiveColumns();
    if (activeColumns.length === 0) {
      showBanner('Select at least one export field in the dropdown first.', 'warn');
      return;
    }

    const includePii =
      !exportConfig.disablePii &&
      activeColumns.some((c) => FIELD_BY_KEY.get(c.key)?.pii);

    btn.disabled = true;
    const originalText = btn.textContent;
    btn.textContent = 'Exporting...';
    showBanner('Fetching filtered leads via DriveCentric Smart List service...', 'info');

    try {
      const res = await chrome.runtime.sendMessage({
        type: 'DC_EXPORT_ALL_PAGE_LEADS',
        includePii
      });
      if (!res?.ok || res.result?.status !== 'ready') {
        showBanner(res?.error || 'Could not collect leads from this view.', 'warn');
        return;
      }

      const leads = Array.isArray(res.result.leads) ? res.result.leads : [];
      if (leads.length === 0) {
        showBanner('No leads found in this view.', 'warn');
        return;
      }

      const fallbackStoreGuid = res.result.activeStoreId || res.crmStoreId || '';
      const enriched = leads.map((l) => {
        const storeGuid = l.storeGuid || fallbackStoreGuid;
        const storeParam = storeGuid ? `?storeId=${encodeURIComponent(storeGuid)}` : '';
        return {
          ...l,
          storeGuid,
          deeplink: `drivecentric://lead/${l.customerId}${storeParam}`
        };
      });

      const header = activeColumns.map((c) => csvEscape(c.key)).join(',');
      const lines = enriched.map((row) =>
        activeColumns.map((c) => csvEscape(row[c.key] ?? '')).join(',')
      );
      const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `drivecentric-leads-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      let copied = false;
      if (enriched.length <= 2000) {
        try {
          await navigator.clipboard.writeText(enriched.map((l) => l.deeplink).join('\n'));
          copied = true;
        } catch {
          copied = false;
        }
      }

      const uniqueCustomers = new Set(enriched.map((l) => l.customerId)).size;
      const totalNote =
        res.result.targetTotal && enriched.length < res.result.targetTotal
          ? `${enriched.length}/${res.result.targetTotal} leads`
          : `${enriched.length} leads`;
      const uniqueNote =
        uniqueCustomers !== enriched.length ? ` (${uniqueCustomers} unique customers)` : '';
      showBanner(
        `Exported ${totalNote}${uniqueNote} · ${activeColumns.length} cols — CSV downloaded${copied ? ' & links copied' : ''}.`,
        'success'
      );
    } catch (err) {
      showBanner(err?.message || 'Failed to export leads.', 'warn');
    } finally {
      btn.disabled = false;
      btn.textContent = originalText;
    }
  }

  function closeModal() {
    const backdrop = document.getElementById(EXPORT_MENU_ID);
    if (backdrop) backdrop.remove();
  }

  function openExportModal(exportBtn) {
    closeModal();

    const backdrop = document.createElement('div');
    backdrop.id = EXPORT_MENU_ID;
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Configure export columns');
    Object.assign(backdrop.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '2147483646',
      background: 'rgba(2, 6, 23, 0.72)',
      backdropFilter: 'blur(3px)',
      display: 'grid',
      placeItems: 'center',
      padding: '20px',
      fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif'
    });

    const modal = document.createElement('div');
    Object.assign(modal.style, {
      width: '440px',
      maxWidth: '100%',
      maxHeight: '82vh',
      display: 'flex',
      flexDirection: 'column',
      background: '#0b0e16',
      color: '#f5f7ff',
      border: '1px solid #334155',
      borderRadius: '12px',
      boxShadow: '0 24px 60px rgba(0, 0, 0, 0.65)',
      fontSize: '13px',
      overflow: 'hidden'
    });

    // Header + Disable PII switch
    const head = document.createElement('div');
    Object.assign(head.style, {
      padding: '14px 16px 12px',
      borderBottom: '1px solid #1e293b',
      display: 'flex',
      flexDirection: 'column',
      gap: '10px'
    });

    const titleRow = document.createElement('div');
    Object.assign(titleRow.style, {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: '10px'
    });
    const titleWrap = document.createElement('div');
    const title = document.createElement('div');
    title.textContent = 'Export Columns';
    title.style.fontSize = '16px';
    title.style.fontWeight = '700';
    const sub = document.createElement('div');
    sub.textContent = 'Toggle fields and drag to reorder. Saved automatically.';
    sub.style.fontSize = '12px';
    sub.style.color = '#94a3b8';
    titleWrap.append(title, sub);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = '✕';
    closeBtn.setAttribute('aria-label', 'Close');
    Object.assign(closeBtn.style, {
      width: '32px',
      height: '32px',
      border: 'none',
      borderRadius: '6px',
      background: 'transparent',
      color: '#94a3b8',
      fontSize: '15px',
      cursor: 'pointer'
    });
    closeBtn.addEventListener('click', () => cleanup());
    titleRow.append(titleWrap, closeBtn);

    const controlsRow = document.createElement('div');
    Object.assign(controlsRow.style, {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '8px'
    });

    const piiLabel = document.createElement('label');
    Object.assign(piiLabel.style, {
      flex: '1',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '8px',
      padding: '8px 10px',
      borderRadius: '7px',
      background: '#131826',
      border: '1px solid #1e293b',
      cursor: 'pointer',
      fontSize: '12px',
      fontWeight: '600'
    });
    const piiText = document.createElement('span');
    piiText.textContent = 'Disable PII fields';
    const piiToggle = document.createElement('input');
    piiToggle.type = 'checkbox';
    piiToggle.checked = exportConfig.disablePii;
    piiToggle.style.cursor = 'pointer';
    piiToggle.addEventListener('change', async () => {
      exportConfig.disablePii = piiToggle.checked;
      if (exportConfig.disablePii) {
        exportConfig.columns = exportConfig.columns.map((c) =>
          FIELD_BY_KEY.get(c.key)?.pii ? { ...c, enabled: false } : c
        );
      }
      await saveConfig();
      renderList();
    });
    piiLabel.append(piiText, piiToggle);

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.textContent = 'Reset';
    Object.assign(resetBtn.style, {
      background: '#131826',
      border: '1px solid #334155',
      borderRadius: '7px',
      color: '#cbd5e1',
      fontSize: '12px',
      fontWeight: '600',
      cursor: 'pointer',
      padding: '8px 12px'
    });
    resetBtn.addEventListener('click', async () => {
      exportConfig = getDefaultConfig();
      await saveConfig();
      piiToggle.checked = exportConfig.disablePii;
      renderList();
    });

    controlsRow.append(piiLabel, resetBtn);
    head.append(titleRow, controlsRow);
    modal.appendChild(head);

    // Reorderable list
    const listEl = document.createElement('div');
    Object.assign(listEl.style, {
      overflowY: 'auto',
      padding: '10px 16px',
      display: 'flex',
      flexDirection: 'column',
      gap: '5px',
      flex: '1'
    });

    let draggedKey = null;

    function renderList() {
      listEl.textContent = '';
      for (const col of exportConfig.columns) {
        const meta = FIELD_BY_KEY.get(col.key);
        if (!meta) continue;
        const lockedPii = exportConfig.disablePii && meta.pii;

        const row = document.createElement('div');
        row.draggable = true;
        row.dataset.key = col.key;
        Object.assign(row.style, {
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '8px 10px',
          borderRadius: '7px',
          background: '#131826',
          border: '1px solid #1e293b',
          opacity: lockedPii ? '0.45' : '1',
          cursor: 'grab',
          userSelect: 'none'
        });

        row.addEventListener('dragstart', (e) => {
          draggedKey = col.key;
          row.style.opacity = '0.35';
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', col.key);
          }
        });
        row.addEventListener('dragend', () => {
          draggedKey = null;
          row.style.opacity = lockedPii ? '0.45' : '1';
        });
        row.addEventListener('dragover', (e) => {
          e.preventDefault();
          row.style.borderColor = '#3b82f6';
        });
        row.addEventListener('dragleave', () => {
          row.style.borderColor = '#1e293b';
        });
        row.addEventListener('drop', async (e) => {
          e.preventDefault();
          row.style.borderColor = '#1e293b';
          const fromKey = draggedKey || e.dataTransfer?.getData('text/plain');
          const toKey = col.key;
          if (!fromKey || fromKey === toKey) return;

          const fromIdx = exportConfig.columns.findIndex((c) => c.key === fromKey);
          const toIdx = exportConfig.columns.findIndex((c) => c.key === toKey);
          if (fromIdx === -1 || toIdx === -1) return;

          const [moved] = exportConfig.columns.splice(fromIdx, 1);
          exportConfig.columns.splice(toIdx, 0, moved);
          await saveConfig();
          renderList();
        });

        const handle = document.createElement('span');
        handle.textContent = '⋮⋮';
        handle.style.color = '#64748b';
        handle.style.fontSize = '13px';
        handle.style.letterSpacing = '-2px';

        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = !lockedPii && col.enabled;
        cb.disabled = lockedPii;
        cb.style.cursor = lockedPii ? 'not-allowed' : 'pointer';
        cb.addEventListener('change', async () => {
          col.enabled = cb.checked;
          await saveConfig();
          updateFooterCount();
        });

        const label = document.createElement('span');
        label.textContent = meta.label;
        label.style.flex = '1';
        label.style.fontSize = '13px';

        row.append(handle, cb, label);

        if (meta.pii) {
          const badge = document.createElement('span');
          badge.textContent = 'PII';
          Object.assign(badge.style, {
            fontSize: '10px',
            fontWeight: '700',
            padding: '2px 6px',
            borderRadius: '4px',
            background: '#78350f',
            color: '#fcd34d'
          });
          row.appendChild(badge);
        }

        listEl.appendChild(row);
      }
      updateFooterCount();
    }

    // Footer
    const footer = document.createElement('div');
    Object.assign(footer.style, {
      padding: '12px 16px',
      borderTop: '1px solid #1e293b',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: '8px'
    });
    const countLabel = document.createElement('span');
    countLabel.style.fontSize = '12px';
    countLabel.style.color = '#94a3b8';

    const footerActions = document.createElement('div');
    Object.assign(footerActions.style, { display: 'flex', gap: '8px' });

    const doneBtn = document.createElement('button');
    doneBtn.type = 'button';
    doneBtn.textContent = 'Done';
    Object.assign(doneBtn.style, {
      background: '#1e293b',
      color: '#e2e8f0',
      border: '1px solid #334155',
      borderRadius: '6px',
      padding: '8px 14px',
      fontSize: '13px',
      fontWeight: '600',
      cursor: 'pointer'
    });
    doneBtn.addEventListener('click', () => cleanup());

    const goBtn = document.createElement('button');
    goBtn.type = 'button';
    goBtn.textContent = 'Export CSV';
    Object.assign(goBtn.style, {
      background: '#2563eb',
      color: '#ffffff',
      border: 'none',
      borderRadius: '6px',
      padding: '8px 14px',
      fontSize: '13px',
      fontWeight: '700',
      cursor: 'pointer'
    });
    goBtn.addEventListener('click', () => {
      cleanup();
      handleExportClick(exportBtn);
    });

    function updateFooterCount() {
      const n = getActiveColumns().length;
      countLabel.textContent = `${n} field${n === 1 ? '' : 's'} selected · saved`;
    }

    const onEsc = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        cleanup();
      }
    };
    const cleanup = () => {
      document.removeEventListener('keydown', onEsc, true);
      closeModal();
    };

    backdrop.addEventListener('mousedown', (e) => {
      if (e.target === backdrop) cleanup();
    });
    document.addEventListener('keydown', onEsc, true);

    footerActions.append(doneBtn, goBtn);
    footer.append(countLabel, footerActions);
    modal.append(listEl, footer);
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);
    renderList();
  }

  function ensureExportButton() {
    if (document.getElementById(EXPORT_GROUP_ID)) return;
    const anchor = findLeadsHeaderAnchor();
    if (!anchor || !anchor.parentElement) return;

    const group = document.createElement('div');
    group.id = EXPORT_GROUP_ID;
    Object.assign(group.style, {
      display: 'inline-flex',
      alignItems: 'stretch',
      marginRight: '10px',
      borderRadius: '6px',
      border: '1px solid #334155',
      background: '#1e293b',
      overflow: 'hidden'
    });

    const btn = document.createElement('button');
    btn.id = EXPORT_BTN_ID;
    btn.type = 'button';
    btn.textContent = 'Export Lead IDs';
    btn.title = 'Export all filtered leads using your selected columns';
    Object.assign(btn.style, {
      padding: '6px 11px',
      border: 'none',
      background: 'transparent',
      color: '#e2e8f0',
      fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
      fontSize: '12px',
      fontWeight: '600',
      cursor: 'pointer',
      lineHeight: '1.2',
      whiteSpace: 'nowrap',
      transition: 'background-color 140ms ease'
    });

    const dropBtn = document.createElement('button');
    dropBtn.type = 'button';
    dropBtn.textContent = '▾';
    dropBtn.setAttribute('aria-label', 'Configure export fields');
    dropBtn.title = 'Choose & reorder export fields (PII controls)';
    Object.assign(dropBtn.style, {
      padding: '6px 8px',
      border: 'none',
      borderLeft: '1px solid #334155',
      background: 'transparent',
      color: '#cbd5e1',
      fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
      fontSize: '12px',
      cursor: 'pointer',
      lineHeight: '1.2',
      transition: 'background-color 140ms ease'
    });

    for (const b of [btn, dropBtn]) {
      b.addEventListener('mouseenter', () => {
        b.style.background = '#2563eb';
        b.style.color = '#ffffff';
      });
      b.addEventListener('mouseleave', () => {
        b.style.background = 'transparent';
        b.style.color = b === btn ? '#e2e8f0' : '#cbd5e1';
      });
    }

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeModal();
      handleExportClick(btn);
    });

    dropBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openExportModal(btn);
    });

    group.append(btn, dropBtn);
    anchor.parentElement.insertBefore(group, anchor);
  }

  let scanTimer = null;
  const scheduleEnsure = () => {
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      ensureExportButton();
    }, 300);
  };

  loadConfig().then(() => {
    if (document.body) {
      ensureExportButton();
      const observer = new MutationObserver(scheduleEnsure);
      observer.observe(document.body, { childList: true, subtree: true });
    }
  });

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'DC_SHOW_TOAST') {
      showBanner(message.text || '', message.tone || 'info');
      sendResponse({ ok: true });
      return false;
    }
    return false;
  });
})();
