(() => {
  if (window.__dcBridgeInstalled) return;
  window.__dcBridgeInstalled = true;

  const EXPORT_BTN_ID = 'dc-export-lead-ids-btn';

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
    }, 3400);
  }

  function csvEscape(value) {
    const str = String(value ?? '');
    return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  }

  function findLeadsHeaderAnchor() {
    // Exact DriveCentric Smart List header action bar (sits immediately left of the ⋮ menu button).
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

  async function handleExportClick(btn) {
    if (btn.disabled) return;
    btn.disabled = true;
    const originalText = btn.textContent;
    btn.textContent = 'Exporting IDs...';
    showBanner('Scrolling through Leads list to collect all Lead IDs...', 'info');

    try {
      const res = await chrome.runtime.sendMessage({ type: 'DC_EXPORT_ALL_PAGE_LEADS' });
      if (!res?.ok || res.result?.status !== 'ready') {
        showBanner(res?.error || 'Could not collect Lead IDs from this view.', 'warn');
        return;
      }

      const leads = Array.isArray(res.result.leads) ? res.result.leads : [];
      if (leads.length === 0) {
        showBanner('No Lead IDs found in this view.', 'warn');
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

      const header = 'customerId,storeGuid,deeplink,stage,source,created';
      const lines = enriched.map((l) =>
        [l.customerId, l.storeGuid, l.deeplink, l.stage, l.source, l.created].map(csvEscape).join(',')
      );
      const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `drivecentric-lead-ids-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      let copied = false;
      try {
        await navigator.clipboard.writeText(enriched.map((l) => l.deeplink).join('\n'));
        copied = true;
      } catch {
        copied = false;
      }

      const totalNote =
        res.result.targetTotal && enriched.length < res.result.targetTotal
          ? ` (${enriched.length}/${res.result.targetTotal})`
          : ` (${enriched.length})`;
      showBanner(
        `Exported${totalNote} Lead IDs — CSV downloaded${copied ? ' & deeplinks copied' : ''}.`,
        'success'
      );
    } catch (err) {
      showBanner(err?.message || 'Failed to export Lead IDs.', 'warn');
    } finally {
      btn.disabled = false;
      btn.textContent = originalText;
    }
  }

  function ensureExportButton() {
    if (document.getElementById(EXPORT_BTN_ID)) return;
    const anchor = findLeadsHeaderAnchor();
    if (!anchor || !anchor.parentElement) return;

    const btn = document.createElement('button');
    btn.id = EXPORT_BTN_ID;
    btn.type = 'button';
    btn.textContent = 'Export Lead IDs';
    btn.title = 'Scrolls the current list and exports all PII-free Lead IDs + drivecentric:// links as CSV';
    Object.assign(btn.style, {
      marginRight: '10px',
      padding: '6px 12px',
      borderRadius: '6px',
      border: '1px solid #334155',
      background: '#1e293b',
      color: '#e2e8f0',
      fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
      fontSize: '12px',
      fontWeight: '600',
      cursor: 'pointer',
      lineHeight: '1.2',
      whiteSpace: 'nowrap',
      transition: 'background-color 140ms ease, border-color 140ms ease'
    });
    btn.addEventListener('mouseenter', () => {
      btn.style.background = '#2563eb';
      btn.style.borderColor = '#3b82f6';
      btn.style.color = '#ffffff';
    });
    btn.addEventListener('mouseleave', () => {
      btn.style.background = '#1e293b';
      btn.style.borderColor = '#334155';
      btn.style.color = '#e2e8f0';
    });
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      handleExportClick(btn);
    });

    anchor.parentElement.insertBefore(btn, anchor);
  }

  let scanTimer = null;
  const scheduleEnsure = () => {
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      ensureExportButton();
    }, 300);
  };

  if (document.body) {
    ensureExportButton();
    const observer = new MutationObserver(scheduleEnsure);
    observer.observe(document.body, { childList: true, subtree: true });
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'DC_SHOW_TOAST') {
      showBanner(message.text || '', message.tone || 'info');
      sendResponse({ ok: true });
      return false;
    }
    return false;
  });
})();
