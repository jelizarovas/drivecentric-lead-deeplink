(() => {
  if (window.__dcBridgeInstalled) return;
  window.__dcBridgeInstalled = true;

  const EXPORT_GROUP_ID = 'dc-export-lead-ids-group';
  const EXPORT_BTN_ID = 'dc-export-lead-ids-btn';
  const EXPORT_MENU_ID = 'dc-export-fields-menu';
  const STORAGE_KEY = 'dcExportFieldConfigV2';

  const FIELD_CATALOG = [
    // Core
    { key: 'customerId', label: 'Customer ID', group: 'Core', pii: false, defaultEnabled: true },
    { key: 'storeId', label: 'Store GUID', group: 'Core', pii: false, defaultEnabled: true },
    { key: 'storeName', label: 'Store Name', group: 'Core', pii: false, defaultEnabled: true },
    { key: 'deeplink', label: 'Deeplink URL', group: 'Core', pii: false, defaultEnabled: true },
    { key: 'currentStageName', label: 'Current Stage', group: 'Core', pii: false, defaultEnabled: true },
    { key: 'sourceDescription', label: 'Source Description', group: 'Core', pii: false, defaultEnabled: true },
    { key: 'dealDateCreated', label: 'Deal Date Created', group: 'Core', pii: false, defaultEnabled: true },

    // Appointments
    { key: 'appointmentDate', label: 'Appointment Date', group: 'Appointments', pii: false, defaultEnabled: false },
    { key: 'appointmentTime', label: 'Appointment Time', group: 'Appointments', pii: false, defaultEnabled: false },
    { key: 'appointmentStatus', label: 'Appointment Status', group: 'Appointments', pii: false, defaultEnabled: false },
    { key: 'appointmentType', label: 'Appointment Type', group: 'Appointments', pii: false, defaultEnabled: false },
    { key: 'appointmentAssignedTo', label: 'Appointment Assigned To', group: 'Appointments', pii: false, defaultEnabled: false },
    { key: 'appointmentConfirmedBy', label: 'Appointment Confirmed By', group: 'Appointments', pii: false, defaultEnabled: false },
    { key: 'appointmentCreatedBy', label: 'Appointment Created By', group: 'Appointments', pii: false, defaultEnabled: false },
    { key: 'confirmed', label: 'Confirmed', group: 'Appointments', pii: false, defaultEnabled: false },
    { key: 'upcomingAppointmentDate', label: 'Upcoming Appt Date', group: 'Appointments', pii: false, defaultEnabled: false },
    { key: 'upcomingAppointmentTime', label: 'Upcoming Appt Time', group: 'Appointments', pii: false, defaultEnabled: false },
    { key: 'upcomingAppointmentTypeFriendly', label: 'Upcoming Appt Type', group: 'Appointments', pii: false, defaultEnabled: false },
    { key: 'latestAppointmentCompletedShow', label: 'Latest Appt Show', group: 'Appointments', pii: false, defaultEnabled: false },
    { key: 'appointmentGuid', label: 'Appointment GUID', group: 'Appointments', pii: false, defaultEnabled: false },

    // Deal Lifecycle
    { key: 'dealGuid', label: 'Deal GUID', group: 'Deal Lifecycle', pii: false, defaultEnabled: false },
    { key: 'dealId', label: 'Deal ID', group: 'Deal Lifecycle', pii: false, defaultEnabled: false },
    { key: 'currentStageDate', label: 'Current Stage Date', group: 'Deal Lifecycle', pii: false, defaultEnabled: false },
    { key: 'dateEngaged', label: 'Date Engaged', group: 'Deal Lifecycle', pii: false, defaultEnabled: false },
    { key: 'dateVisit', label: 'Date Visit', group: 'Deal Lifecycle', pii: false, defaultEnabled: false },
    { key: 'dateProposal', label: 'Date Proposal', group: 'Deal Lifecycle', pii: false, defaultEnabled: false },
    { key: 'dateSold', label: 'Date Sold', group: 'Deal Lifecycle', pii: false, defaultEnabled: false },
    { key: 'dateDelivered', label: 'Date Delivered', group: 'Deal Lifecycle', pii: false, defaultEnabled: false },
    { key: 'soldStatus', label: 'Sold Status', group: 'Deal Lifecycle', pii: false, defaultEnabled: false },
    { key: 'deadReason', label: 'Dead Reason', group: 'Deal Lifecycle', pii: false, defaultEnabled: false },
    { key: 'isSnoozed', label: 'Is Snoozed', group: 'Deal Lifecycle', pii: false, defaultEnabled: false },
    { key: 'sourceTypeFriendly', label: 'Source Type', group: 'Deal Lifecycle', pii: false, defaultEnabled: false },
    { key: 'sourceDetails', label: 'Source Details', group: 'Deal Lifecycle', pii: false, defaultEnabled: false },
    { key: 'websiteReferrer', label: 'Website Referrer', group: 'Deal Lifecycle', pii: false, defaultEnabled: false },
    { key: 'responseTime', label: 'Response Time', group: 'Deal Lifecycle', pii: false, defaultEnabled: false },
    { key: 'responseUserTime', label: 'Response User Time', group: 'Deal Lifecycle', pii: false, defaultEnabled: false },

    // Team & Reps
    { key: 'dealSales1Profile', label: 'Deal Sales 1', group: 'Team & Reps', pii: false, defaultEnabled: false },
    { key: 'dealSales2Profile', label: 'Deal Sales 2', group: 'Team & Reps', pii: false, defaultEnabled: false },
    { key: 'dealBDCProfile', label: 'Deal BDC', group: 'Team & Reps', pii: false, defaultEnabled: false },
    { key: 'closer', label: 'Closer', group: 'Team & Reps', pii: false, defaultEnabled: false },
    { key: 'customerSales1Profile', label: 'Customer Sales 1', group: 'Team & Reps', pii: false, defaultEnabled: false },
    { key: 'customerSales2Profile', label: 'Customer Sales 2', group: 'Team & Reps', pii: false, defaultEnabled: false },
    { key: 'customerBDCProfile', label: 'Customer BDC', group: 'Team & Reps', pii: false, defaultEnabled: false },
    { key: 'serviceAdvisorName', label: 'Service Advisor', group: 'Team & Reps', pii: false, defaultEnabled: false },

    // Vehicle & Trade
    { key: 'vehicleYearMakeModelTrim', label: 'Vehicle', group: 'Vehicle & Trade', pii: false, defaultEnabled: false },
    { key: 'vehicleNewUsed', label: 'New / Used', group: 'Vehicle & Trade', pii: false, defaultEnabled: false },
    { key: 'vehicleYear', label: 'Vehicle Year', group: 'Vehicle & Trade', pii: false, defaultEnabled: false },
    { key: 'vehicleMake', label: 'Vehicle Make', group: 'Vehicle & Trade', pii: false, defaultEnabled: false },
    { key: 'vehicleModel', label: 'Vehicle Model', group: 'Vehicle & Trade', pii: false, defaultEnabled: false },
    { key: 'vehicleTrim', label: 'Vehicle Trim', group: 'Vehicle & Trade', pii: false, defaultEnabled: false },
    { key: 'vehicleStockNumber', label: 'Stock No.', group: 'Vehicle & Trade', pii: false, defaultEnabled: false },
    { key: 'vehicleVIN', label: 'Vehicle VIN', group: 'Vehicle & Trade', pii: false, defaultEnabled: false },
    { key: 'vehicleMSRP', label: 'Vehicle MSRP', group: 'Vehicle & Trade', pii: false, defaultEnabled: false },
    { key: 'vehicleMileage', label: 'Vehicle Mileage', group: 'Vehicle & Trade', pii: false, defaultEnabled: false },
    { key: 'tradeVehicle', label: 'Trade Vehicle', group: 'Vehicle & Trade', pii: false, defaultEnabled: false },
    { key: 'tradeVIN', label: 'Trade VIN', group: 'Vehicle & Trade', pii: false, defaultEnabled: false },
    { key: 'tradeStockNumber', label: 'Trade Stock No.', group: 'Vehicle & Trade', pii: false, defaultEnabled: false },
    { key: 'tradeMileage', label: 'Trade Mileage', group: 'Vehicle & Trade', pii: false, defaultEnabled: false },

    // Activity & Engagement
    { key: 'phoneStatus', label: 'Phone Count', group: 'Activity & Engagement', pii: false, defaultEnabled: false },
    { key: 'textStatus', label: 'Text Count', group: 'Activity & Engagement', pii: false, defaultEnabled: false },
    { key: 'emailStatus', label: 'Email Count', group: 'Activity & Engagement', pii: false, defaultEnabled: false },
    { key: 'videoStatus', label: 'Video Count', group: 'Activity & Engagement', pii: false, defaultEnabled: false },
    { key: 'photoStatus', label: 'Photo Count', group: 'Activity & Engagement', pii: false, defaultEnabled: false },
    { key: 'latestAttempt', label: 'Last Attempt', group: 'Activity & Engagement', pii: false, defaultEnabled: false },
    { key: 'latestEngagement', label: 'Latest Engagement', group: 'Activity & Engagement', pii: false, defaultEnabled: false },
    { key: 'lastActivity', label: 'Last Activity', group: 'Activity & Engagement', pii: false, defaultEnabled: false },
    { key: 'lastVisitDate', label: 'Last Visit Date', group: 'Activity & Engagement', pii: false, defaultEnabled: false },
    { key: 'nextFollowUp', label: 'Next Follow-Up', group: 'Activity & Engagement', pii: false, defaultEnabled: false },
    { key: 'pageViews', label: 'Page Views', group: 'Activity & Engagement', pii: false, defaultEnabled: false },
    { key: 'timeOnSite', label: 'Time On Site', group: 'Activity & Engagement', pii: false, defaultEnabled: false },

    // DMS & Gross
    { key: 'dmsDealNumber', label: 'DMS Deal Number', group: 'DMS & Gross', pii: false, defaultEnabled: false },
    { key: 'dmsDealType', label: 'DMS Deal Type', group: 'DMS & Gross', pii: false, defaultEnabled: false },
    { key: 'dmsDateDelivered', label: 'DMS Date Delivered', group: 'DMS & Gross', pii: false, defaultEnabled: false },
    { key: 'dmsFrontGross', label: 'DMS Front Gross', group: 'DMS & Gross', pii: false, defaultEnabled: false },
    { key: 'dmsBackGross', label: 'DMS Back Gross', group: 'DMS & Gross', pii: false, defaultEnabled: false },
    { key: 'dmsTotalGross', label: 'DMS Total Gross', group: 'DMS & Gross', pii: false, defaultEnabled: false },
    { key: 'dmsRetailPrice', label: 'DMS Retail Price', group: 'DMS & Gross', pii: false, defaultEnabled: false },
    { key: 'dmsMonthlyPayment', label: 'DMS Monthly Payment', group: 'DMS & Gross', pii: false, defaultEnabled: false },
    { key: 'dmsTermMonths', label: 'DMS Term Months', group: 'DMS & Gross', pii: false, defaultEnabled: false },
    { key: 'dmsapr', label: 'DMS APR', group: 'DMS & Gross', pii: false, defaultEnabled: false },
    { key: 'dmsTradeAllowance', label: 'DMS Trade Allowance', group: 'DMS & Gross', pii: false, defaultEnabled: false },

    // PII Fields (locked & disabled by default)
    { key: 'customerFullName', label: 'Customer Full Name', group: 'PII Fields', pii: true, defaultEnabled: false },
    { key: 'nickName', label: 'Nickname', group: 'PII Fields', pii: true, defaultEnabled: false },
    { key: 'customerDOB', label: 'Date of Birth', group: 'PII Fields', pii: true, defaultEnabled: false },
    { key: 'customerEmail', label: 'Email', group: 'PII Fields', pii: true, defaultEnabled: false },
    { key: 'customerPhone', label: 'Phone', group: 'PII Fields', pii: true, defaultEnabled: false },
    { key: 'customerCellPhone', label: 'Cell Phone', group: 'PII Fields', pii: true, defaultEnabled: false },
    { key: 'customerHomePhone', label: 'Home Phone', group: 'PII Fields', pii: true, defaultEnabled: false },
    { key: 'customerWorkPhone', label: 'Work Phone', group: 'PII Fields', pii: true, defaultEnabled: false },
    { key: 'customerStreetAddress1', label: 'Street Address 1', group: 'PII Fields', pii: true, defaultEnabled: false },
    { key: 'customerStreetAddress2', label: 'Street Address 2', group: 'PII Fields', pii: true, defaultEnabled: false },
    { key: 'customerCity', label: 'City', group: 'PII Fields', pii: true, defaultEnabled: false },
    { key: 'customerState', label: 'State', group: 'PII Fields', pii: true, defaultEnabled: false },
    { key: 'customerZip', label: 'ZIP Code', group: 'PII Fields', pii: true, defaultEnabled: false },
    { key: 'appointmentNotes', label: 'Appointment Notes', group: 'PII Fields', pii: true, defaultEnabled: false },
    { key: 'lastNote', label: 'Last Note', group: 'PII Fields', pii: true, defaultEnabled: false },
    { key: 'latestDealLogMessage', label: 'Latest Deal Log', group: 'PII Fields', pii: true, defaultEnabled: false }
  ];

  const GROUP_ORDER = [
    'Core',
    'Appointments',
    'Deal Lifecycle',
    'Team & Reps',
    'Vehicle & Trade',
    'Activity & Engagement',
    'DMS & Gross',
    'PII Fields'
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
        includePii,
        fields: activeColumns.map((c) => c.key)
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

  const MODAL_STYLE_ID = 'dc-export-modal-styles';

  function ensureModalStyles() {
    if (document.getElementById(MODAL_STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = MODAL_STYLE_ID;
    style.textContent = `
      #${EXPORT_MENU_ID} {
        position: fixed;
        inset: 0;
        z-index: 2147483646;
        background: rgba(5, 8, 15, 0.72);
        backdrop-filter: blur(3px);
        display: grid;
        place-items: center;
        padding: 20px;
        font: 14px/1.45 system-ui, "Segoe UI", -apple-system, Roboto, sans-serif;
        color: #f5f7ff;
      }
      #${EXPORT_MENU_ID} *, #${EXPORT_MENU_ID} *::before, #${EXPORT_MENU_ID} *::after {
        box-sizing: border-box;
      }
      .dc-em-dialog {
        width: 440px;
        max-width: 100%;
        max-height: 84vh;
        display: flex;
        flex-direction: column;
        background: radial-gradient(circle at 100% 0%, #1b2847 0%, transparent 65%), #0b0e16;
        color: #f5f7ff;
        border: 1px solid #ffffff1c;
        border-radius: 10px;
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.65);
        overflow: hidden;
      }
      .dc-em-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 14px 8px 12px 16px;
      }
      .dc-em-brand {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
      }
      .dc-em-mark {
        width: 32px;
        height: 32px;
        border-radius: 8px;
        background: linear-gradient(135deg, #1d4ed8, #0284c7);
        display: grid;
        place-items: center;
        font-size: 13px;
        font-weight: 800;
        letter-spacing: -0.03em;
        color: #ffffff;
        flex-shrink: 0;
      }
      .dc-em-title-stack {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        height: 32px;
      }
      .dc-em-title {
        font-size: 18px;
        line-height: 20px;
        font-weight: 700;
        letter-spacing: -0.025em;
        color: #f5f7ff;
      }
      .dc-em-sub {
        font-size: 12px;
        line-height: 12px;
        color: #a6b0c8;
      }
      .dc-em-icon-btn {
        width: 44px;
        height: 44px;
        border: none;
        border-radius: 6px;
        background: transparent;
        color: #a6b0c8;
        font-size: 16px;
        display: grid;
        place-items: center;
        cursor: pointer;
        transition: background-color 140ms ease, color 140ms ease;
      }
      .dc-em-icon-btn:hover { background: #ffffff0e; color: #f5f7ff; }
      .dc-em-icon-btn:focus-visible { outline: 2px solid #93c5fd; outline-offset: -2px; background: #ffffff1f; color: #f5f7ff; }

      .dc-em-search-wrap {
        padding: 4px 16px 12px;
      }
      .dc-em-search {
        width: 100%;
        min-height: 44px;
        padding: 0 12px;
        border: 1px solid #55627e;
        border-radius: 6px;
        background: #131826;
        color: #f5f7ff;
        font: inherit;
        font-size: 13px;
        outline: none;
        transition: border-color 140ms ease, background-color 140ms ease;
      }
      .dc-em-search::placeholder { color: #8390ad; }
      .dc-em-search:focus { background: #1c2438; border-color: #93c5fd; }

      .dc-em-pii-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        min-height: 48px;
        padding: 8px 16px;
        cursor: pointer;
        user-select: none;
        transition: background-color 140ms ease;
      }
      .dc-em-pii-row:hover { background: #ffffff0e; }
      .dc-em-pii-copy { display: flex; flex-direction: column; }
      .dc-em-pii-title { font-size: 14px; font-weight: 600; color: #f5f7ff; }
      .dc-em-pii-hint { font-size: 12px; color: #a6b0c8; }

      /* Vibink 36x22px binary switch */
      .dc-em-switch {
        position: relative;
        width: 36px;
        height: 22px;
        flex-shrink: 0;
      }
      .dc-em-switch input {
        opacity: 0;
        width: 36px;
        height: 22px;
        margin: 0;
        position: absolute;
        inset: 0;
        cursor: pointer;
        z-index: 2;
      }
      .dc-em-switch-track {
        position: absolute;
        inset: 0;
        border-radius: 999px;
        background: #475569;
        transition: background-color 140ms ease;
      }
      .dc-em-switch-thumb {
        position: absolute;
        top: 2px;
        left: 2px;
        width: 18px;
        height: 18px;
        border-radius: 999px;
        background: #ffffff;
        transition: transform 140ms ease;
      }
      .dc-em-switch input:checked ~ .dc-em-switch-track { background: #2563eb; }
      .dc-em-switch input:checked ~ .dc-em-switch-thumb { transform: translateX(14px); }
      .dc-em-switch input:focus-visible ~ .dc-em-switch-track { outline: 2px solid #93c5fd; outline-offset: 2px; }

      .dc-em-divider { height: 1px; background: #ffffff14; flex-shrink: 0; }

      .dc-em-body {
        overflow-y: auto;
        flex: 1;
        display: flex;
        flex-direction: column;
      }
      .dc-em-section-label {
        padding: 10px 16px 6px;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: #a6b0c8;
      }
      .dc-em-selected-row {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 40px;
        padding: 6px 12px 6px 16px;
        cursor: grab;
        user-select: none;
        border-top: 1px solid transparent;
        border-bottom: 1px solid transparent;
        transition: background-color 140ms ease, border-color 140ms ease;
      }
      .dc-em-selected-row:hover { background: #ffffff0e; }
      .dc-em-selected-row.is-drop { border-top-color: #3b82f6; background: #ffffff14; }
      .dc-em-handle { color: #64748b; font-size: 12px; letter-spacing: -2px; flex-shrink: 0; }
      .dc-em-index { color: #8390ad; font-size: 12px; min-width: 18px; flex-shrink: 0; }
      .dc-em-row-label { flex: 1; font-size: 13px; font-weight: 500; color: #f5f7ff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .dc-em-remove {
        width: 28px;
        height: 28px;
        border: none;
        border-radius: 6px;
        background: transparent;
        color: #a6b0c8;
        cursor: pointer;
        display: grid;
        place-items: center;
        font-size: 12px;
      }
      .dc-em-remove:hover { background: #ffffff14; color: #fda4af; }
      .dc-em-remove:focus-visible { outline: 2px solid #93c5fd; outline-offset: -2px; }

      .dc-em-group-btn {
        width: 100%;
        min-height: 44px;
        padding: 8px 16px;
        border: none;
        background: transparent;
        color: #f5f7ff;
        font: inherit;
        font-size: 14px;
        font-weight: 600;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        cursor: pointer;
        text-align: left;
        transition: background-color 140ms ease;
      }
      .dc-em-group-btn:hover { background: #ffffff0e; }
      .dc-em-group-btn:focus-visible { outline: 2px solid #93c5fd; outline-offset: -2px; background: #ffffff1f; }
      .dc-em-group-left { display: flex; align-items: center; gap: 8px; }
      .dc-em-tag {
        font-size: 11px;
        line-height: 16px;
        font-weight: 600;
        padding: 1px 6px;
        border-radius: 4px;
        background: #ffffff14;
        color: #cbd5e1;
      }
      .dc-em-tag.active { background: #1d4ed8; color: #ffffff; }
      .dc-em-tag.pii { background: #78350f; color: #fcd34d; }

      .dc-em-field-row {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 40px;
        padding: 6px 16px 6px 28px;
        cursor: pointer;
        user-select: none;
        transition: background-color 140ms ease;
      }
      .dc-em-field-row:hover { background: #ffffff0e; }
      .dc-em-field-row.locked { opacity: 0.45; cursor: not-allowed; }
      .dc-em-field-key {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 11px;
        color: #8390ad;
        flex-shrink: 0;
      }
      .dc-em-empty { padding: 8px 16px 12px; font-size: 13px; color: #a6b0c8; }

      .dc-em-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 12px 16px;
        border-top: 1px solid #ffffff14;
      }
      .dc-em-footer-meta { font-size: 12px; color: #a6b0c8; }
      .dc-em-footer-actions { display: flex; align-items: center; gap: 6px; }
      .dc-em-ghost-btn {
        min-height: 40px;
        padding: 0 12px;
        border: none;
        border-radius: 6px;
        background: transparent;
        color: #93c5fd;
        font: inherit;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        transition: background-color 140ms ease;
      }
      .dc-em-ghost-btn:hover { background: #ffffff0e; }
      .dc-em-ghost-btn:focus-visible { outline: 2px solid #93c5fd; outline-offset: -2px; background: #ffffff1f; }
      .dc-em-primary-btn {
        min-height: 40px;
        padding: 0 16px;
        border: none;
        border-radius: 6px;
        background: #2563eb;
        color: #ffffff;
        font: inherit;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        transition: background-color 140ms ease;
      }
      .dc-em-primary-btn:hover { background: #3b82f6; }
      .dc-em-primary-btn:focus-visible { outline: 2px solid #bfdbfe; outline-offset: -2px; background: #3b82f6; }

      @media (prefers-reduced-motion: reduce) {
        #${EXPORT_MENU_ID} * { transition-duration: 0.001ms !important; }
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function closeModal() {
    const backdrop = document.getElementById(EXPORT_MENU_ID);
    if (backdrop) backdrop.remove();
  }

  function openExportModal(exportBtn) {
    ensureModalStyles();
    closeModal();

    const backdrop = document.createElement('div');
    backdrop.id = EXPORT_MENU_ID;
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Export Columns');

    const modal = document.createElement('div');
    modal.className = 'dc-em-dialog';

    // Compact Vibink-style header (32px mark + stacked title/subtitle + 44px close button)
    const header = document.createElement('div');
    header.className = 'dc-em-header';

    const brand = document.createElement('div');
    brand.className = 'dc-em-brand';
    const mark = document.createElement('div');
    mark.className = 'dc-em-mark';
    mark.textContent = 'DC';
    const stack = document.createElement('div');
    stack.className = 'dc-em-title-stack';
    const title = document.createElement('div');
    title.className = 'dc-em-title';
    title.textContent = 'Export Columns';
    const sub = document.createElement('div');
    sub.className = 'dc-em-sub';
    sub.textContent = 'Saved automatically';
    stack.append(title, sub);
    brand.append(mark, stack);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'dc-em-icon-btn';
    closeBtn.textContent = '✕';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.addEventListener('click', () => cleanup());

    header.append(brand, closeBtn);
    modal.appendChild(header);

    // Search field
    const searchWrap = document.createElement('div');
    searchWrap.className = 'dc-em-search-wrap';
    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'dc-em-search';
    searchInput.placeholder = 'Search fields (appointment, vehicle, gross...)';
    searchInput.addEventListener('input', () => renderList());
    searchWrap.appendChild(searchInput);
    modal.appendChild(searchWrap);

    // Edge-to-edge Disable PII binary switch row
    const piiRow = document.createElement('label');
    piiRow.className = 'dc-em-pii-row';
    const piiCopy = document.createElement('span');
    piiCopy.className = 'dc-em-pii-copy';
    const piiTitle = document.createElement('span');
    piiTitle.className = 'dc-em-pii-title';
    piiTitle.textContent = 'Disable PII fields';
    const piiHint = document.createElement('span');
    piiHint.className = 'dc-em-pii-hint';
    piiHint.textContent = 'Blocks customer names, phones, emails, addresses, and notes';
    piiCopy.append(piiTitle, piiHint);

    const switchWrap = document.createElement('span');
    switchWrap.className = 'dc-em-switch';
    const piiToggle = document.createElement('input');
    piiToggle.type = 'checkbox';
    piiToggle.checked = exportConfig.disablePii;
    const switchTrack = document.createElement('span');
    switchTrack.className = 'dc-em-switch-track';
    const switchThumb = document.createElement('span');
    switchThumb.className = 'dc-em-switch-thumb';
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
    switchWrap.append(piiToggle, switchTrack, switchThumb);
    piiRow.append(piiCopy, switchWrap);
    modal.appendChild(piiRow);

    const divTop = document.createElement('div');
    divTop.className = 'dc-em-divider';
    modal.appendChild(divTop);

    // Scrollable body
    const listEl = document.createElement('div');
    listEl.className = 'dc-em-body';

    const expandedGroups = new Set(['Core', 'Appointments']);
    let draggedKey = null;

    function renderList() {
      listEl.textContent = '';
      const q = (searchInput.value || '').trim().toLowerCase();
      const colByKey = new Map(exportConfig.columns.map((c) => [c.key, c]));
      const activeCols = getActiveColumns();

      if (!q) {
        const orderLabel = document.createElement('div');
        orderLabel.className = 'dc-em-section-label';
        orderLabel.textContent = `Selected order · drag to reorder (${activeCols.length})`;
        listEl.appendChild(orderLabel);

        if (activeCols.length === 0) {
          const empty = document.createElement('div');
          empty.className = 'dc-em-empty';
          empty.textContent = 'No fields selected. Choose fields from a category below.';
          listEl.appendChild(empty);
        } else {
          activeCols.forEach((col, idx) => {
            const meta = FIELD_BY_KEY.get(col.key);
            if (!meta) return;

            const row = document.createElement('div');
            row.className = 'dc-em-selected-row';
            row.draggable = true;
            row.dataset.key = col.key;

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
              row.style.opacity = '1';
              row.classList.remove('is-drop');
            });
            row.addEventListener('dragover', (e) => {
              e.preventDefault();
              row.classList.add('is-drop');
            });
            row.addEventListener('dragleave', () => {
              row.classList.remove('is-drop');
            });
            row.addEventListener('drop', async (e) => {
              e.preventDefault();
              row.classList.remove('is-drop');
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
            handle.className = 'dc-em-handle';
            handle.textContent = '⋮⋮';

            const num = document.createElement('span');
            num.className = 'dc-em-index';
            num.textContent = `${idx + 1}.`;

            const label = document.createElement('span');
            label.className = 'dc-em-row-label';
            label.textContent = meta.label;

            const removeBtn = document.createElement('button');
            removeBtn.type = 'button';
            removeBtn.className = 'dc-em-remove';
            removeBtn.textContent = '✕';
            removeBtn.setAttribute('aria-label', `Remove ${meta.label}`);
            removeBtn.addEventListener('click', async () => {
              col.enabled = false;
              await saveConfig();
              renderList();
            });

            row.append(handle, num, label);
            if (meta.pii) {
              const badge = document.createElement('span');
              badge.className = 'dc-em-tag pii';
              badge.textContent = 'PII';
              row.appendChild(badge);
            }
            row.appendChild(removeBtn);
            listEl.appendChild(row);
          });
        }

        const midDiv = document.createElement('div');
        midDiv.className = 'dc-em-divider';
        midDiv.style.margin = '6px 0 2px';
        listEl.appendChild(midDiv);
      }

      const catLabel = document.createElement('div');
      catLabel.className = 'dc-em-section-label';
      catLabel.textContent = q ? 'Matching fields' : 'All fields by category';
      listEl.appendChild(catLabel);

      let totalMatches = 0;

      for (const groupName of GROUP_ORDER) {
        const groupFields = FIELD_CATALOG.filter((f) => {
          if (f.group !== groupName) return false;
          if (!q) return true;
          return (
            f.label.toLowerCase().includes(q) ||
            f.key.toLowerCase().includes(q) ||
            f.group.toLowerCase().includes(q)
          );
        });
        if (groupFields.length === 0) continue;
        totalMatches += groupFields.length;

        const isOpen = Boolean(q) || expandedGroups.has(groupName);
        const isPiiGroup = groupName === 'PII Fields';
        const selectedInGroup = groupFields.filter((f) => {
          const c = colByKey.get(f.key);
          return c?.enabled && !(exportConfig.disablePii && f.pii);
        }).length;

        const groupBtn = document.createElement('button');
        groupBtn.type = 'button';
        groupBtn.className = 'dc-em-group-btn';
        groupBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');

        const leftWrap = document.createElement('span');
        leftWrap.className = 'dc-em-group-left';
        const gTitle = document.createElement('span');
        gTitle.textContent = groupName;
        const gCount = document.createElement('span');
        gCount.className = selectedInGroup > 0 ? 'dc-em-tag active' : 'dc-em-tag';
        gCount.textContent = `${selectedInGroup}/${groupFields.length}`;
        leftWrap.append(gTitle, gCount);

        if (isPiiGroup && exportConfig.disablePii) {
          const lockTag = document.createElement('span');
          lockTag.className = 'dc-em-tag pii';
          lockTag.textContent = 'Locked';
          leftWrap.appendChild(lockTag);
        }

        const chev = document.createElement('span');
        chev.style.color = '#a6b0c8';
        chev.textContent = isOpen ? '▾' : '▸';

        groupBtn.append(leftWrap, chev);
        groupBtn.addEventListener('click', () => {
          if (expandedGroups.has(groupName)) expandedGroups.delete(groupName);
          else expandedGroups.add(groupName);
          renderList();
        });
        listEl.appendChild(groupBtn);

        if (isOpen) {
          for (const meta of groupFields) {
            const col = colByKey.get(meta.key);
            if (!col) continue;
            const lockedPii = exportConfig.disablePii && meta.pii;

            const row = document.createElement('label');
            row.className = lockedPii ? 'dc-em-field-row locked' : 'dc-em-field-row';

            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.checked = !lockedPii && col.enabled;
            cb.disabled = lockedPii;
            cb.style.cursor = lockedPii ? 'not-allowed' : 'pointer';
            cb.addEventListener('change', async () => {
              col.enabled = cb.checked;
              await saveConfig();
              renderList();
            });

            const label = document.createElement('span');
            label.className = 'dc-em-row-label';
            label.textContent = meta.label;

            const keyHint = document.createElement('span');
            keyHint.className = 'dc-em-field-key';
            keyHint.textContent = meta.key;

            row.append(cb, label, keyHint);
            listEl.appendChild(row);
          }
        }
      }

      if (q && totalMatches === 0) {
        const noMatch = document.createElement('div');
        noMatch.className = 'dc-em-empty';
        noMatch.textContent = `No fields matching "${searchInput.value.trim()}".`;
        listEl.appendChild(noMatch);
      }

      updateFooterCount();
    }

    // Footer
    const footer = document.createElement('div');
    footer.className = 'dc-em-footer';
    const countLabel = document.createElement('span');
    countLabel.className = 'dc-em-footer-meta';

    const footerActions = document.createElement('div');
    footerActions.className = 'dc-em-footer-actions';

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'dc-em-ghost-btn';
    resetBtn.textContent = 'Reset';
    resetBtn.addEventListener('click', async () => {
      exportConfig = getDefaultConfig();
      await saveConfig();
      piiToggle.checked = exportConfig.disablePii;
      renderList();
    });

    const goBtn = document.createElement('button');
    goBtn.type = 'button';
    goBtn.className = 'dc-em-primary-btn';
    goBtn.textContent = 'Export CSV';
    goBtn.addEventListener('click', () => {
      cleanup();
      handleExportClick(exportBtn);
    });

    function updateFooterCount() {
      const n = getActiveColumns().length;
      countLabel.textContent = `${n} field${n === 1 ? '' : 's'} selected`;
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

    footerActions.append(resetBtn, goBtn);
    footer.append(countLabel, footerActions);
    modal.append(listEl, footer);
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);
    renderList();
    searchInput.focus();
  }

  function ensureExportButton() {
    if (document.getElementById(EXPORT_GROUP_ID)) return;
    const anchor = findLeadsHeaderAnchor();
    if (!anchor || !anchor.parentElement) return;

    const group = document.createElement('div');
    group.id = EXPORT_GROUP_ID;
    Object.assign(group.style, {
      display: 'inline-flex',
      alignItems: 'center',
      height: '36px',
      marginRight: '8px',
      borderRadius: '4px',
      border: '1px solid transparent',
      background: 'transparent',
      overflow: 'hidden',
      transition: 'background-color 140ms ease'
    });

    const btn = document.createElement('button');
    btn.id = EXPORT_BTN_ID;
    btn.type = 'button';
    btn.textContent = 'Export Lead IDs';
    btn.title = 'Export all filtered leads using your selected columns';
    Object.assign(btn.style, {
      height: '36px',
      padding: '8px 12px',
      border: 'none',
      background: 'transparent',
      color: 'var(--color-primary-text, #FCFCFC)',
      fontFamily: "Roboto, 'Helvetica Neue', sans-serif",
      fontSize: '13px',
      fontWeight: '600',
      cursor: 'pointer',
      lineHeight: '1',
      whiteSpace: 'nowrap',
      display: 'inline-flex',
      alignItems: 'center',
      WebkitFontSmoothing: 'antialiased',
      transition: 'background-color 140ms ease'
    });

    const dropBtn = document.createElement('button');
    dropBtn.type = 'button';
    dropBtn.textContent = '▾';
    dropBtn.setAttribute('aria-label', 'Configure export fields');
    dropBtn.title = 'Choose & reorder export fields (PII controls)';
    Object.assign(dropBtn.style, {
      height: '36px',
      padding: '8px 8px',
      border: 'none',
      borderLeft: '1px solid transparent',
      background: 'transparent',
      color: 'var(--color-primary-text, #FCFCFC)',
      fontFamily: "Roboto, 'Helvetica Neue', sans-serif",
      fontSize: '12px',
      fontWeight: '600',
      cursor: 'pointer',
      lineHeight: '1',
      display: 'inline-flex',
      alignItems: 'center',
      transition: 'background-color 140ms ease, border-color 140ms ease'
    });

    group.addEventListener('mouseenter', () => {
      group.style.background = 'var(--color-background-surface, #2A2C32)';
      dropBtn.style.borderLeftColor = 'var(--color-surface-border, #36383F)';
    });
    group.addEventListener('mouseleave', () => {
      group.style.background = 'transparent';
      dropBtn.style.borderLeftColor = 'transparent';
    });

    for (const b of [btn, dropBtn]) {
      b.addEventListener('mouseenter', () => {
        b.style.background = 'var(--color-list-item-hover, #36383F)';
      });
      b.addEventListener('mouseleave', () => {
        b.style.background = 'transparent';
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
