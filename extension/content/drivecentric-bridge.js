(() => {
  if (window.__dcBridgeInstalled) return;
  window.__dcBridgeInstalled = true;

  const EXPORT_GROUP_ID = 'dc-export-lead-ids-group';
  const EXPORT_BTN_ID = 'dc-export-lead-ids-btn';
  const EXPORT_MENU_ID = 'dc-export-fields-menu';
  const STORAGE_KEY = 'dcExportFieldConfigV3';
  const LEGACY_STORAGE_KEY = 'dcExportFieldConfigV2';
  const BRIDGE_VERSION = (() => {
    try {
      return chrome.runtime?.getManifest?.()?.version || '0.1.9';
    } catch {
      return '0.1.9';
    }
  })();
  const BRIDGE_INSTANCE_ID = `${BRIDGE_VERSION}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  function formatLocalTimestamp(date = new Date()) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
  }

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

  const APPT_DEFAULT_KEYS = new Set([
    'customerId',
    'storeId',
    'storeName',
    'deeplink',
    'appointmentDate',
    'appointmentTime',
    'appointmentStatus',
    'appointmentType',
    'appointmentAssignedTo',
    'confirmed',
    'vehicleYearMakeModelTrim'
  ]);

  function getCurrentViewType() {
    const headerTitle = (
      document.querySelector(
        'drc-smart-header .smart-list-header__title, drc-smart-header h1, drc-smart-header h2, drc-smart-header'
      )?.textContent || ''
    ).trim();
    if (/appointment/i.test(headerTitle) || /appointment/i.test(`${location.pathname}${location.hash}`)) {
      return 'appointments';
    }
    return 'leads';
  }

  function getDefaultConfig(viewType = 'leads') {
    const isAppts = viewType === 'appointments';
    return {
      columns: FIELD_CATALOG.map((f) => ({
        key: f.key,
        enabled: f.pii ? false : isAppts ? APPT_DEFAULT_KEYS.has(f.key) : f.defaultEnabled
      }))
    };
  }

  function normalizeConfig(saved, viewType = 'leads') {
    if (!saved || typeof saved !== 'object') return getDefaultConfig(viewType);
    const seen = new Set();
    const cols = [];
    const isAppts = viewType === 'appointments';

    if (Array.isArray(saved.columns)) {
      for (const item of saved.columns) {
        if (!item || typeof item.key !== 'string' || !FIELD_BY_KEY.has(item.key) || seen.has(item.key)) {
          continue;
        }
        seen.add(item.key);
        const meta = FIELD_BY_KEY.get(item.key);
        // PII fields are permanently locked and never enabled.
        cols.push({
          key: item.key,
          enabled: meta.pii ? false : Boolean(item.enabled)
        });
      }
    }

    for (const f of FIELD_CATALOG) {
      if (!seen.has(f.key)) {
        cols.push({
          key: f.key,
          enabled: f.pii ? false : isAppts ? APPT_DEFAULT_KEYS.has(f.key) : f.defaultEnabled
        });
      }
    }

    return { columns: cols };
  }

  let exportConfigs = {
    leads: getDefaultConfig('leads'),
    appointments: getDefaultConfig('appointments')
  };

  function getViewConfig(viewType = getCurrentViewType()) {
    return viewType === 'appointments' ? exportConfigs.appointments : exportConfigs.leads;
  }

  function hasValidRuntime() {
    try {
      return Boolean(
        typeof chrome !== 'undefined' &&
          chrome.runtime &&
          chrome.runtime.id &&
          typeof chrome.runtime.sendMessage === 'function'
      );
    } catch {
      return false;
    }
  }

  async function loadConfig() {
    if (!hasValidRuntime() || !chrome.storage?.local) return;
    try {
      const data = await chrome.storage.local.get([STORAGE_KEY, LEGACY_STORAGE_KEY]);
      const v3 = data?.[STORAGE_KEY];
      const legacy = data?.[LEGACY_STORAGE_KEY];
      exportConfigs = {
        leads: normalizeConfig(v3?.leads || legacy, 'leads'),
        appointments: normalizeConfig(v3?.appointments, 'appointments')
      };
    } catch {
      exportConfigs = {
        leads: getDefaultConfig('leads'),
        appointments: getDefaultConfig('appointments')
      };
    }
  }

  async function saveConfig() {
    if (!hasValidRuntime() || !chrome.storage?.local) return;
    try {
      await chrome.storage.local.set({ [STORAGE_KEY]: exportConfigs });
    } catch {
      // ignore storage errors
    }
  }

  let activeToastTimer = null;
  let activeToastRemoveTimer = null;

  function dismissBanner() {
    if (activeToastTimer) {
      clearTimeout(activeToastTimer);
      activeToastTimer = null;
    }
    if (activeToastRemoveTimer) {
      clearTimeout(activeToastRemoveTimer);
      activeToastRemoveTimer = null;
    }
    const existing = document.getElementById('dc-bridge-banner');
    if (existing) existing.remove();
  }

  function showBanner(message, tone = 'info', options = {}) {
    dismissBanner();

    const colors = {
      info: '#111827',
      success: '#065f46',
      warn: '#92400e'
    };
    const bg = colors[tone] || colors.info;
    const durationMs = typeof options.durationMs === 'number' ? options.durationMs : 4200;
    const persistent = Boolean(options.persistent);

    const el = document.createElement('div');
    el.id = 'dc-bridge-banner';
    el.setAttribute('role', 'status');
    Object.assign(el.style, {
      position: 'fixed',
      bottom: '20px',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: '2147483647',
      display: 'inline-flex',
      alignItems: 'center',
      gap: '12px',
      maxWidth: 'min(560px, calc(100vw - 32px))',
      padding: '11px 14px 11px 16px',
      borderRadius: '10px',
      background: bg,
      color: '#f8fafc',
      border: 'none',
      fontFamily: "Roboto, 'Helvetica Neue', sans-serif",
      fontSize: '13px',
      fontWeight: '500',
      lineHeight: '1.35',
      boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
      overflow: 'hidden',
      transition: 'opacity 180ms ease'
    });

    const textEl = document.createElement('span');
    textEl.textContent = message;
    textEl.style.flex = '1';
    el.appendChild(textEl);

    let cancelBtn = null;
    if (typeof options.onCancel === 'function') {
      cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.textContent = 'Cancel';
      Object.assign(cancelBtn.style, {
        border: 'none',
        borderRadius: '6px',
        padding: '4px 10px',
        background: 'rgba(255, 255, 255, 0.14)',
        color: '#ffffff',
        fontFamily: 'inherit',
        fontSize: '12px',
        fontWeight: '600',
        cursor: 'pointer',
        flexShrink: '0'
      });
      cancelBtn.addEventListener('click', (e) => {
        if (!e.isTrusted) return;
        options.onCancel();
      });
      el.appendChild(cancelBtn);
    }

    if (!persistent) {
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.textContent = '✕';
      closeBtn.setAttribute('aria-label', 'Dismiss notification');
      Object.assign(closeBtn.style, {
        border: 'none',
        borderRadius: '6px',
        width: '24px',
        height: '24px',
        padding: '0',
        background: 'transparent',
        color: 'rgba(248, 250, 252, 0.78)',
        fontFamily: 'inherit',
        fontSize: '13px',
        cursor: 'pointer',
        display: 'grid',
        placeItems: 'center',
        flexShrink: '0'
      });
      closeBtn.addEventListener('click', () => dismissBanner());
      el.appendChild(closeBtn);
    }

    let progressBar = null;
    if (options.showProgress) {
      const track = document.createElement('div');
      Object.assign(track.style, {
        position: 'absolute',
        left: '0',
        right: '0',
        bottom: '0',
        height: '3px',
        background: 'rgba(255, 255, 255, 0.12)'
      });
      progressBar = document.createElement('div');
      Object.assign(progressBar.style, {
        height: '100%',
        width: '0%',
        background: '#3b82f6',
        transition: 'width 180ms ease'
      });
      track.appendChild(progressBar);
      el.appendChild(track);
    }

    (document.body || document.documentElement).appendChild(el);

    if (!persistent && durationMs > 0) {
      let remaining = durationMs;
      let startedAt = Date.now();

      const startTimer = () => {
        startedAt = Date.now();
        activeToastTimer = setTimeout(() => {
          el.style.opacity = '0';
          activeToastRemoveTimer = setTimeout(() => {
            if (el.isConnected) el.remove();
          }, 200);
        }, remaining);
      };

      el.addEventListener('mouseenter', () => {
        if (activeToastTimer) {
          clearTimeout(activeToastTimer);
          activeToastTimer = null;
          remaining = Math.max(800, remaining - (Date.now() - startedAt));
        }
      });
      el.addEventListener('mouseleave', () => {
        if (!activeToastTimer && el.isConnected && el.style.opacity !== '0') {
          startTimer();
        }
      });

      startTimer();
    }

    return {
      update(nextText, percent = null) {
        textEl.textContent = nextText;
        if (progressBar && typeof percent === 'number' && Number.isFinite(percent)) {
          progressBar.style.width = `${Math.max(0, Math.min(100, percent))}%`;
        }
      },
      dismiss: dismissBanner
    };
  }

  function csvEscape(value) {
    let str = String(value ?? '');
    if ((/^[\t\r ]*[=+\-@|]/.test(str) || /^[\t\r]/.test(str)) && !/^-?\d+(\.\d+)?$/.test(str.trim())) {
      str = `'${str}`;
    }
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

  function getActiveColumns(viewType = getCurrentViewType()) {
    return getViewConfig(viewType).columns.filter((c) => {
      const meta = FIELD_BY_KEY.get(c.key);
      if (!meta || meta.pii) return false;
      return c.enabled;
    });
  }

  let exportInFlight = false;

  async function handleExportClick(btn) {
    if (exportInFlight || btn.disabled) return;
    if (!hasValidRuntime()) {
      showBanner('Extension was updated — refresh this DriveCentric tab to reconnect.', 'warn');
      return;
    }
    const viewType = getCurrentViewType();
    const activeColumns = getActiveColumns(viewType);
    if (activeColumns.length === 0) {
      showBanner('Select at least one export field first.', 'warn');
      return;
    }
    saveConfig();

    exportInFlight = true;
    const exportStartedAt = performance.now();
    const setBtnState = (disabled, text) => {
      const liveBtn = document.getElementById(EXPORT_BTN_ID) || btn;
      liveBtn.disabled = disabled;
      liveBtn.textContent = text;
    };

    const originalText = btn.textContent || 'Export';
    setBtnState(true, 'Exporting…');

    let port = null;
    let userCancelled = false;
    let finished = false;
    const seenKeys = new Set();
    const uniqueCustomers = new Set();
    const csvChunks = [`${activeColumns.map((c) => csvEscape(c.key)).join(',')}\n`];
    let totalRows = 0;
    let targetTotal = 0;
    let exportMethod = viewType === 'appointments' ? 'angular-appointments' : 'angular-service';

    const progressToast = showBanner('Connecting to DriveCentric Smart List…', 'info', {
      persistent: true,
      showProgress: true,
      onCancel: () => {
        userCancelled = true;
        try {
          port?.postMessage({ type: 'cancel' });
          port?.disconnect();
        } catch {
          // ignore
        }
        finalize('cancelled');
      }
    });

    const finalize = (outcome, extra = {}) => {
      if (finished) return;
      finished = true;
      exportInFlight = false;
      setBtnState(false, originalText);
      try {
        port?.disconnect();
      } catch {
        // ignore
      }
      port = null;

      if (outcome === 'cancelled') {
        showBanner(
          totalRows > 0
            ? `Export cancelled (${totalRows.toLocaleString()} rows fetched before cancel).`
            : 'Export cancelled.',
          'warn'
        );
        return;
      }

      if (outcome === 'error') {
        showBanner(extra.error || 'Could not collect records from this view.', 'warn');
        return;
      }

      if (totalRows === 0) {
        showBanner('No records found in this view.', 'warn');
        return;
      }

      const blob = new Blob(csvChunks, { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const prefix =
        exportMethod === 'angular-appointments' ? 'drivecentric-appointments' : 'drivecentric-leads';
      a.download = `${prefix}-${formatLocalTimestamp()}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);

      const noun = exportMethod === 'angular-appointments' ? 'appointments' : 'leads';
      const totalNote =
        targetTotal && totalRows < targetTotal
          ? `${totalRows.toLocaleString()}/${targetTotal.toLocaleString()} ${noun}`
          : `${totalRows.toLocaleString()} ${noun}`;
      const uniqueNote =
        uniqueCustomers.size !== totalRows ? ` · ${uniqueCustomers.size.toLocaleString()} unique` : '';
      const elapsedSec = `${((performance.now() - exportStartedAt) / 1000).toFixed(1)}s`;
      const failNote =
        extra.failedPagesCount > 0 ? ` · ${extra.failedPagesCount} page(s) failed` : '';
      showBanner(
        `✅ Exported ${totalNote}${uniqueNote} · ${elapsedSec}${failNote}`,
        extra.failedPagesCount > 0 ? 'warn' : 'success'
      );
    };

    try {
      port = chrome.runtime.connect({ name: 'dc-export' });
      port.onMessage.addListener((msg) => {
        if (finished || !msg || typeof msg !== 'object') return;
        if (msg.type === 'batch') {
          if (msg.method) exportMethod = msg.method;
          if (msg.targetTotal && msg.targetTotal > targetTotal) targetTotal = msg.targetTotal;
          const batchLines = [];
          for (const tuple of msg.rows || []) {
            const rowKey = tuple[0];
            const customerId = tuple[1];
            if (!rowKey || seenKeys.has(rowKey)) continue;
            seenKeys.add(rowKey);
            if (customerId) uniqueCustomers.add(customerId);
            totalRows += 1;
            const cells = tuple.slice(2);
            batchLines.push(cells.map(csvEscape).join(','));
          }
          if (batchLines.length > 0) {
            csvChunks.push(`${batchLines.join('\n')}\n`);
          }
          const pct = targetTotal > 0 ? Math.min(99, Math.round((totalRows / targetTotal) * 100)) : null;
          const label =
            targetTotal > 0
              ? `Exporting ${totalRows.toLocaleString()} / ${targetTotal.toLocaleString()} (${pct}%)…`
              : `Exporting ${totalRows.toLocaleString()} records…`;
          progressToast.update(label, pct ?? 35);
          setBtnState(true, pct !== null ? `Exporting ${pct}%` : `Exporting ${totalRows.toLocaleString()}`);
          return;
        }
        if (msg.type === 'done') {
          if (msg.method) exportMethod = msg.method;
          if (msg.targetTotal) targetTotal = msg.targetTotal;
          progressToast.update('Building CSV…', 100);
          finalize('done', { failedPagesCount: msg.failedPagesCount || 0 });
          return;
        }
        if (msg.type === 'cancelled') {
          finalize('cancelled');
          return;
        }
        if (msg.type === 'error') {
          finalize('error', { error: msg.error });
        }
      });

      port.onDisconnect.addListener(() => {
        if (!finished) {
          finalize(userCancelled ? 'cancelled' : 'error', {
            error: 'Export connection closed unexpectedly.'
          });
        }
      });

      port.postMessage({
        type: 'start',
        fields: activeColumns.map((c) => c.key)
      });
    } catch (err) {
      finalize('error', { error: err?.message || 'Failed to start export.' });
    }
  }

  const MODAL_STYLE_ID = 'dc-export-modal-styles';

  function ensureModalStyles() {
    const existing = document.getElementById(MODAL_STYLE_ID);
    if (existing) {
      if (existing.dataset.dcBridgeVersion === BRIDGE_VERSION) return;
      existing.remove();
    }
    const style = document.createElement('style');
    style.id = MODAL_STYLE_ID;
    style.dataset.dcBridgeVersion = BRIDGE_VERSION;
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
        font: 14px/1.45 Roboto, 'Helvetica Neue', sans-serif;
        color: #f5f7ff;
      }
      #${EXPORT_MENU_ID} *, #${EXPORT_MENU_ID} *::before, #${EXPORT_MENU_ID} *::after {
        box-sizing: border-box;
      }
      .dc-em-dialog {
        width: 760px;
        max-width: calc(100vw - 32px);
        height: 78vh;
        max-height: 640px;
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
        flex-shrink: 0;
      }
      .dc-em-header-right {
        display: flex;
        align-items: center;
        gap: 8px;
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

      .dc-em-divider { height: 1px; background: #ffffff14; flex-shrink: 0; }

      /* Two-column body where each column scrolls independently */
      .dc-em-columns {
        display: grid;
        grid-template-columns: 1.2fr 0.95fr;
        flex: 1;
        min-height: 0;
        overflow: hidden;
      }
      @media (max-width: 680px) {
        .dc-em-columns {
          grid-template-columns: 1fr;
          grid-template-rows: minmax(0, 1fr) minmax(0, 1fr);
        }
        .dc-em-pane.right {
          border-left: none;
          border-top: 1px solid #ffffff14;
        }
      }
      .dc-em-pane {
        display: flex;
        flex-direction: column;
        min-height: 0;
        overflow: hidden;
      }
      .dc-em-pane.right {
        border-left: 1px solid #ffffff14;
      }
      .dc-em-pane-top {
        padding: 10px 14px;
        border-bottom: 1px solid #ffffff14;
        display: flex;
        flex-direction: column;
        gap: 8px;
        flex-shrink: 0;
      }
      .dc-em-pane-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .dc-em-pane-actions {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .dc-em-mini-btn {
        min-height: 28px;
        padding: 0 8px;
        border: none;
        border-radius: 5px;
        background: transparent;
        color: #93c5fd;
        font: inherit;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        transition: background-color 140ms ease;
      }
      .dc-em-mini-btn:hover { background: #ffffff12; }
      .dc-em-mini-btn:focus-visible { outline: 2px solid #93c5fd; outline-offset: -2px; }
      .dc-em-mini-btn.active {
        background: #1d4ed8;
        color: #ffffff;
      }
      .dc-em-mini-btn.active:hover { background: #2563eb; }
      .dc-em-tag.empty { background: #ffffff0a; color: #64748b; }

      .dc-em-search {
        width: 100%;
        min-height: 38px;
        padding: 0 11px;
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

      .dc-em-scroll {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
      }
      .dc-em-section-label {
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: #a6b0c8;
      }
      .dc-em-selected-row {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: 40px;
        padding: 6px 10px 6px 14px;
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

      .dc-em-group-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        min-height: 42px;
        padding-right: 8px;
        transition: background-color 140ms ease;
      }
      .dc-em-group-row:hover { background: #ffffff0a; }
      .dc-em-group-btn {
        flex: 1;
        min-height: 42px;
        padding: 8px 8px 8px 14px;
        border: none;
        background: transparent;
        color: #f5f7ff;
        font: inherit;
        font-size: 13px;
        font-weight: 600;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        cursor: pointer;
        text-align: left;
      }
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
        min-height: 38px;
        padding: 5px 14px 5px 26px;
        cursor: pointer;
        user-select: none;
        transition: background-color 140ms ease;
      }
      .dc-em-field-row:hover { background: #ffffff0e; }
      .dc-em-field-row.locked { opacity: 0.42; cursor: not-allowed; }
      .dc-em-field-key {
        font-family: inherit;
        font-size: 12px;
        color: #8390ad;
        flex-shrink: 0;
      }
      .dc-em-empty { padding: 14px; font-size: 13px; color: #a6b0c8; }

      .dc-em-footer {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 10px;
        padding: 12px 16px;
        border-top: 1px solid #ffffff14;
        flex-shrink: 0;
      }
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

  let activeModalCleanup = null;

  function closeModal() {
    if (activeModalCleanup) {
      const fn = activeModalCleanup;
      activeModalCleanup = null;
      fn();
    }
    const backdrop = document.getElementById(EXPORT_MENU_ID);
    if (backdrop) backdrop.remove();
  }

  function openExportModal(exportBtn) {
    ensureModalStyles();
    closeModal();

    const viewType = getCurrentViewType();
    let viewConfig = getViewConfig(viewType);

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
    sub.textContent = `${viewType === 'appointments' ? 'Appointments' : 'Leads'} · Saved automatically`;
    stack.append(title, sub);
    brand.append(mark, stack);

    const headerRight = document.createElement('div');
    headerRight.className = 'dc-em-header-right';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'dc-em-icon-btn';
    closeBtn.textContent = '✕';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.addEventListener('click', () => cleanup());

    headerRight.append(closeBtn);
    header.append(brand, headerRight);
    modal.appendChild(header);

    const divTop = document.createElement('div');
    divTop.className = 'dc-em-divider';
    modal.appendChild(divTop);

    // Two-column layout: Left = Grouped Field Catalog + Search, Right = Selected Order (drag-reorder)
    const columnsWrap = document.createElement('div');
    columnsWrap.className = 'dc-em-columns';

    // Left pane
    const leftPane = document.createElement('div');
    leftPane.className = 'dc-em-pane';

    const leftTop = document.createElement('div');
    leftTop.className = 'dc-em-pane-top';

    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'dc-em-search';
    searchInput.placeholder = 'Search fields (appointment, vehicle, gross...)';
    searchInput.addEventListener('input', () => renderAll());

    let showAllFields = false;
    let activeFieldKeys = null; // null = loading, Set = detected populated keys on this view
    let modalAlive = true;

    const isFieldVisibleInCatalog = (meta) => {
      if (!meta) return false;
      if (showAllFields) return true;
      if (!activeFieldKeys || activeFieldKeys.size === 0) return !meta.pii;
      return activeFieldKeys.has(meta.key);
    };

    const leftBar = document.createElement('div');
    leftBar.className = 'dc-em-pane-bar';
    const leftLabel = document.createElement('span');
    leftLabel.className = 'dc-em-section-label';
    leftLabel.textContent = 'Active fields';

    const leftActions = document.createElement('div');
    leftActions.className = 'dc-em-pane-actions';

    const showAllBtn = document.createElement('button');
    showAllBtn.type = 'button';
    showAllBtn.className = 'dc-em-mini-btn';
    showAllBtn.setAttribute('aria-pressed', 'false');
    showAllBtn.textContent = 'Show all';
    showAllBtn.title = 'Toggle between active populated fields on this view and all catalog fields';
    showAllBtn.addEventListener('click', () => {
      showAllFields = !showAllFields;
      showAllBtn.classList.toggle('active', showAllFields);
      showAllBtn.setAttribute('aria-pressed', showAllFields ? 'true' : 'false');
      showAllBtn.textContent = showAllFields ? 'Active only' : 'Show all';
      renderCatalogPane();
    });

    const selectAllBtn = document.createElement('button');
    selectAllBtn.type = 'button';
    selectAllBtn.className = 'dc-em-mini-btn';
    selectAllBtn.textContent = 'Select all';
    selectAllBtn.addEventListener('click', async () => {
      const q = (searchInput.value || '').trim().toLowerCase();
      for (const col of viewConfig.columns) {
        const meta = FIELD_BY_KEY.get(col.key);
        if (!meta || meta.pii) continue;
        if (!isFieldVisibleInCatalog(meta)) continue;
        if (
          q &&
          !meta.label.toLowerCase().includes(q) &&
          !meta.key.toLowerCase().includes(q) &&
          !meta.group.toLowerCase().includes(q)
        ) {
          continue;
        }
        col.enabled = true;
      }
      await saveConfig();
      renderAll();
    });

    const deselectAllBtn = document.createElement('button');
    deselectAllBtn.type = 'button';
    deselectAllBtn.className = 'dc-em-mini-btn';
    deselectAllBtn.textContent = 'Deselect all';
    deselectAllBtn.addEventListener('click', async () => {
      const q = (searchInput.value || '').trim().toLowerCase();
      for (const col of viewConfig.columns) {
        const meta = FIELD_BY_KEY.get(col.key);
        if (!meta || meta.pii) continue;
        if (!isFieldVisibleInCatalog(meta)) continue;
        if (
          q &&
          !meta.label.toLowerCase().includes(q) &&
          !meta.key.toLowerCase().includes(q) &&
          !meta.group.toLowerCase().includes(q)
        ) {
          continue;
        }
        col.enabled = false;
      }
      await saveConfig();
      renderAll();
    });

    leftActions.append(showAllBtn, selectAllBtn, deselectAllBtn);
    leftBar.append(leftLabel, leftActions);
    leftTop.append(searchInput, leftBar);

    const catalogScroll = document.createElement('div');
    catalogScroll.className = 'dc-em-scroll';
    leftPane.append(leftTop, catalogScroll);

    // Right pane
    const rightPane = document.createElement('div');
    rightPane.className = 'dc-em-pane right';

    const rightTop = document.createElement('div');
    rightTop.className = 'dc-em-pane-top';
    const rightBar = document.createElement('div');
    rightBar.className = 'dc-em-pane-bar';
    const rightLabel = document.createElement('span');
    rightLabel.className = 'dc-em-section-label';
    rightLabel.textContent = 'Selected order · drag to reorder';

    const clearSelectedBtn = document.createElement('button');
    clearSelectedBtn.type = 'button';
    clearSelectedBtn.className = 'dc-em-mini-btn';
    clearSelectedBtn.textContent = 'Clear';
    clearSelectedBtn.addEventListener('click', async () => {
      for (const col of viewConfig.columns) col.enabled = false;
      await saveConfig();
      renderAll();
    });

    rightBar.append(rightLabel, clearSelectedBtn);
    rightTop.appendChild(rightBar);

    const selectedScroll = document.createElement('div');
    selectedScroll.className = 'dc-em-scroll';
    rightPane.append(rightTop, selectedScroll);

    columnsWrap.append(leftPane, rightPane);
    modal.appendChild(columnsWrap);

    const expandedGroups = new Set(['Core', 'Appointments']);
    let draggedKey = null;

    function renderSelectedPane() {
      const prevScrollTop = selectedScroll.scrollTop;
      selectedScroll.textContent = '';
      const activeCols = getActiveColumns(viewType);
      rightLabel.textContent = `Selected order (${activeCols.length})`;

      if (activeCols.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'dc-em-empty';
        empty.textContent = 'No columns selected. Pick fields on the left to add them.';
        selectedScroll.appendChild(empty);
        return;
      }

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
        row.addEventListener('dragleave', (e) => {
          if (!row.contains(e.relatedTarget)) {
            row.classList.remove('is-drop');
          }
        });
        row.addEventListener('drop', async (e) => {
          e.preventDefault();
          row.classList.remove('is-drop');
          const fromKey = draggedKey || e.dataTransfer?.getData('text/plain');
          const toKey = col.key;
          if (!fromKey || fromKey === toKey) return;

          const fromIdx = viewConfig.columns.findIndex((c) => c.key === fromKey);
          if (fromIdx === -1) return;

          const [moved] = viewConfig.columns.splice(fromIdx, 1);
          const toIdx = viewConfig.columns.findIndex((c) => c.key === toKey);
          if (toIdx === -1) {
            viewConfig.columns.push(moved);
          } else {
            viewConfig.columns.splice(toIdx, 0, moved);
          }
          await saveConfig();
          renderSelectedPane();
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
          renderAll();
        });

        row.append(handle, num, label, removeBtn);
        selectedScroll.appendChild(row);
      });
      selectedScroll.scrollTop = prevScrollTop;
    }

    function renderCatalogPane() {
      const prevScrollTop = catalogScroll.scrollTop;
      catalogScroll.textContent = '';
      const q = (searchInput.value || '').trim().toLowerCase();
      const colByKey = new Map(viewConfig.columns.map((c) => [c.key, c]));
      let totalMatches = 0;
      let hiddenEmptyMatches = 0;

      const isScanning = activeFieldKeys === null && !showAllFields;
      selectAllBtn.disabled = isScanning;
      selectAllBtn.style.opacity = isScanning ? '0.45' : '1';
      selectAllBtn.style.cursor = isScanning ? 'wait' : 'pointer';

      const totalVisibleCatalog = FIELD_CATALOG.filter((f) => isFieldVisibleInCatalog(f)).length;
      if (isScanning) {
        leftLabel.textContent = 'Scanning active fields…';
      } else if (showAllFields) {
        leftLabel.textContent = `All fields (${FIELD_CATALOG.length})`;
      } else if (activeFieldKeys && activeFieldKeys.size > 0) {
        leftLabel.textContent = `Active fields (${totalVisibleCatalog})`;
      } else {
        leftLabel.textContent = `Available fields (${totalVisibleCatalog})`;
      }

      for (const groupName of GROUP_ORDER) {
        const groupMatchesSearch = FIELD_CATALOG.filter((f) => {
          if (f.group !== groupName) return false;
          if (!q) return true;
          return (
            f.label.toLowerCase().includes(q) ||
            f.key.toLowerCase().includes(q) ||
            f.group.toLowerCase().includes(q)
          );
        });
        const groupFields = groupMatchesSearch.filter((f) => isFieldVisibleInCatalog(f));
        hiddenEmptyMatches += groupMatchesSearch.length - groupFields.length;
        if (groupFields.length === 0) continue;
        totalMatches += groupFields.length;

        const isOpen = Boolean(q) || expandedGroups.has(groupName);
        const isPiiGroup = groupName === 'PII Fields';
        const selectedInGroup = groupFields.filter((f) => !f.pii && colByKey.get(f.key)?.enabled).length;

        const groupRow = document.createElement('div');
        groupRow.className = 'dc-em-group-row';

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

        if (isPiiGroup) {
          const lockTag = document.createElement('span');
          lockTag.className = 'dc-em-tag pii';
          lockTag.textContent = '🔒 Locked';
          leftWrap.appendChild(lockTag);
        }

        const chev = document.createElement('span');
        chev.style.color = '#a6b0c8';
        chev.textContent = isOpen ? '▾' : '▸';

        groupBtn.append(leftWrap, chev);
        groupBtn.addEventListener('click', () => {
          if (expandedGroups.has(groupName)) expandedGroups.delete(groupName);
          else expandedGroups.add(groupName);
          renderCatalogPane();
        });
        groupRow.appendChild(groupBtn);

        if (!isPiiGroup) {
          const groupToggleBtn = document.createElement('button');
          groupToggleBtn.type = 'button';
          groupToggleBtn.className = 'dc-em-mini-btn';
          const allSelected = selectedInGroup === groupFields.length;
          groupToggleBtn.textContent = allSelected ? 'Clear' : '+ All';
          groupToggleBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            for (const f of groupFields) {
              const c = colByKey.get(f.key);
              if (c) c.enabled = !allSelected;
            }
            await saveConfig();
            renderAll();
          });
          groupRow.appendChild(groupToggleBtn);
        }

        catalogScroll.appendChild(groupRow);

        if (isOpen) {
          for (const meta of groupFields) {
            const col = colByKey.get(meta.key);
            if (!col) continue;
            const lockedPii = Boolean(meta.pii);
            const isEmptyInView =
              !lockedPii && activeFieldKeys && activeFieldKeys.size > 0 && !activeFieldKeys.has(meta.key);

            const row = document.createElement('label');
            row.className = lockedPii ? 'dc-em-field-row locked' : 'dc-em-field-row';

            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.checked = !lockedPii && col.enabled;
            cb.disabled = lockedPii;
            cb.style.cursor = lockedPii ? 'not-allowed' : 'pointer';
            cb.addEventListener('change', async () => {
              if (lockedPii) return;
              col.enabled = cb.checked;
              await saveConfig();
              renderAll();
            });

            const label = document.createElement('span');
            label.className = 'dc-em-row-label';
            label.textContent = meta.label;

            row.append(cb, label);

            if (isEmptyInView) {
              const emptyTag = document.createElement('span');
              emptyTag.className = 'dc-em-tag empty';
              emptyTag.textContent = 'empty';
              row.appendChild(emptyTag);
            } else {
              const keyHint = document.createElement('span');
              keyHint.className = 'dc-em-field-key';
              keyHint.textContent = meta.key;
              row.appendChild(keyHint);
            }

            catalogScroll.appendChild(row);
          }
        }
      }

      if (q && totalMatches === 0) {
        const noMatch = document.createElement('div');
        noMatch.className = 'dc-em-empty';
        if (!showAllFields && hiddenEmptyMatches > 0) {
          noMatch.textContent = `No active fields matching "${searchInput.value.trim()}" (${hiddenEmptyMatches} hidden empty). `;
          const revealBtn = document.createElement('button');
          revealBtn.type = 'button';
          revealBtn.className = 'dc-em-mini-btn';
          revealBtn.textContent = 'Show all fields';
          revealBtn.addEventListener('click', () => {
            showAllFields = true;
            showAllBtn.classList.add('active');
            showAllBtn.setAttribute('aria-pressed', 'true');
            showAllBtn.textContent = 'Active only';
            renderCatalogPane();
          });
          noMatch.appendChild(revealBtn);
        } else {
          noMatch.textContent = `No fields matching "${searchInput.value.trim()}".`;
        }
        catalogScroll.appendChild(noMatch);
      }
      catalogScroll.scrollTop = prevScrollTop;
    }

    function renderAll() {
      renderCatalogPane();
      renderSelectedPane();
    }

    // Footer
    const footer = document.createElement('div');
    footer.className = 'dc-em-footer';

    const footerActions = document.createElement('div');
    footerActions.className = 'dc-em-footer-actions';

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'dc-em-ghost-btn';
    resetBtn.textContent = 'Reset defaults';
    resetBtn.addEventListener('click', async () => {
      exportConfigs[viewType] = getDefaultConfig(viewType);
      viewConfig = exportConfigs[viewType];
      await saveConfig();
      renderAll();
    });

    const goBtn = document.createElement('button');
    goBtn.type = 'button';
    goBtn.className = 'dc-em-primary-btn';
    goBtn.textContent = 'Export CSV';
    goBtn.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      cleanup();
      handleExportClick(exportBtn);
    });

    const onEsc = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        cleanup();
      }
    };
    const cleanup = () => {
      modalAlive = false;
      activeModalCleanup = null;
      document.removeEventListener('keydown', onEsc, true);
      const existing = document.getElementById(EXPORT_MENU_ID);
      if (existing) existing.remove();
    };
    activeModalCleanup = cleanup;

    backdrop.addEventListener('mousedown', (e) => {
      if (e.target === backdrop) cleanup();
    });
    document.addEventListener('keydown', onEsc, true);

    footerActions.append(resetBtn, goBtn);
    footer.append(footerActions);
    modal.append(footer);
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);
    renderAll();
    searchInput.focus();

    if (!hasValidRuntime()) {
      activeFieldKeys = new Set();
      renderCatalogPane();
      showBanner('Extension was updated — refresh this DriveCentric tab to reconnect.', 'warn');
      return;
    }

    chrome.runtime
      .sendMessage({ type: 'DC_DETECT_ACTIVE_FIELDS' })
      .then((res) => {
        if (!modalAlive) return;
        const keys = Array.isArray(res?.result?.activeFields) ? res.result.activeFields : [];
        activeFieldKeys = new Set(keys);
        renderCatalogPane();
      })
      .catch(() => {
        if (!modalAlive) return;
        activeFieldKeys = new Set();
        renderCatalogPane();
      });
  }

  const BTN_STYLE_ID = 'dc-export-btn-styles';

  function ensureButtonStyles() {
    const existing = document.getElementById(BTN_STYLE_ID);
    if (existing) {
      if (existing.dataset.dcBridgeVersion === BRIDGE_VERSION) return;
      existing.remove();
    }
    const style = document.createElement('style');
    style.id = BTN_STYLE_ID;
    style.dataset.dcBridgeVersion = BRIDGE_VERSION;
    style.textContent = `
      #${EXPORT_GROUP_ID} {
        display: inline-flex;
        align-items: center;
        height: 36px;
        margin-right: 8px;
        border-radius: 4px;
        border: 1px solid transparent;
        background: transparent;
        overflow: hidden;
        transition: background-color 140ms ease;
      }
      #${EXPORT_GROUP_ID}:hover {
        background: var(--color-background-surface, #2A2C32);
      }
      #${EXPORT_GROUP_ID} > button {
        height: 36px;
        border: none;
        border-radius: 0 !important;
        background: transparent;
        color: var(--color-primary-text, #FCFCFC) !important;
        font-family: inherit !important;
        font-size: 14px !important;
        font-weight: 500 !important;
        letter-spacing: normal !important;
        line-height: 1 !important;
        cursor: pointer;
        white-space: nowrap;
        display: inline-flex;
        align-items: center;
        -webkit-font-smoothing: antialiased;
        transition: background-color 140ms ease, border-color 140ms ease;
      }
      #${EXPORT_GROUP_ID} > button:hover {
        background: var(--color-list-item-hover, #36383F);
      }
      #${EXPORT_GROUP_ID} > button:focus-visible {
        outline: 2px solid #93c5fd;
        outline-offset: -2px;
      }
      #${EXPORT_BTN_ID} {
        padding: 8px 12px;
      }
      #${EXPORT_GROUP_ID} > .dc-export-drop-btn {
        padding: 8px 8px;
        border-left: 1px solid transparent;
      }
      #${EXPORT_GROUP_ID}:hover > .dc-export-drop-btn {
        border-left-color: var(--color-surface-border, #36383F);
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function ensureExportButton() {
    if (!hasValidRuntime()) return false;
    const existingGroup = document.getElementById(EXPORT_GROUP_ID);
    if (existingGroup) {
      if (existingGroup.dataset.dcBridgeInstance !== BRIDGE_INSTANCE_ID) {
        existingGroup.remove();
      } else {
        return true;
      }
    }
    const anchor = findLeadsHeaderAnchor();
    if (!anchor || !anchor.parentElement) return false;

    ensureButtonStyles();

    const group = document.createElement('div');
    group.id = EXPORT_GROUP_ID;
    group.dataset.dcBridgeVersion = BRIDGE_VERSION;
    group.dataset.dcBridgeInstance = BRIDGE_INSTANCE_ID;

    const btn = document.createElement('button');
    btn.id = EXPORT_BTN_ID;
    btn.type = 'button';
    btn.textContent = 'Export';
    btn.title = 'Export all filtered records using your selected columns';

    const dropBtn = document.createElement('button');
    dropBtn.type = 'button';
    dropBtn.className = 'dc-export-drop-btn';
    dropBtn.textContent = '▾';
    dropBtn.setAttribute('aria-label', 'Configure export fields');
    dropBtn.title = 'Choose & reorder export fields';

    btn.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      e.preventDefault();
      e.stopPropagation();
      closeModal();
      handleExportClick(btn);
    });

    dropBtn.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      e.preventDefault();
      e.stopPropagation();
      openExportModal(btn);
    });

    group.append(btn, dropBtn);
    anchor.parentElement.insertBefore(group, anchor);
    return true;
  }

  let scanTimer = null;
  let stopWatchTimer = null;
  let observer = null;

  function stopMountWatch() {
    if (scanTimer) {
      clearTimeout(scanTimer);
      scanTimer = null;
    }
    if (stopWatchTimer) {
      clearTimeout(stopWatchTimer);
      stopWatchTimer = null;
    }
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  function startBoundedMountWatch() {
    stopMountWatch();
    if (!document.body || !hasValidRuntime()) return;
    if (ensureExportButton()) return;

    observer = new MutationObserver(() => {
      if (!hasValidRuntime()) {
        stopMountWatch();
        return;
      }
      if (scanTimer) return;
      scanTimer = setTimeout(() => {
        scanTimer = null;
        if (ensureExportButton()) {
          stopMountWatch();
        }
      }, 250);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    // Never keep a permanent document.body observer running during scrolling/typing.
    stopWatchTimer = setTimeout(() => {
      stopMountWatch();
    }, 5000);
  }

  loadConfig().then(() => {
    if (document.body && hasValidRuntime()) {
      startBoundedMountWatch();
      window.addEventListener('hashchange', startBoundedMountWatch);
      window.addEventListener('popstate', startBoundedMountWatch);
      window.navigation?.addEventListener?.('navigatesuccess', startBoundedMountWatch);
    }
  });

  if (hasValidRuntime() && chrome.runtime.onMessage?.addListener) {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message?.type === 'DC_SHOW_TOAST') {
        showBanner(message.text || '', message.tone || 'info');
        sendResponse({ ok: true });
        return false;
      }
      return false;
    });
  }
})();
