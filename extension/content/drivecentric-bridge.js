(() => {
  if (window.__dcBridgeInstalled) return;
  window.__dcBridgeInstalled = true;

  const EXPORT_GROUP_ID = 'dc-export-lead-ids-group';
  const EXPORT_BTN_ID = 'dc-export-lead-ids-btn';
  const EXPORT_MENU_ID = 'dc-export-fields-menu';
  const PRESETS_BTN_ID = 'dc-presets-btn';
  const PRESETS_MODAL_ID = 'dc-presets-modal';
  const PRESETS_POPOVER_ID = 'dc-presets-popover';
  const STAGE_PILL_ID = 'dc-stage-filter-pill';
  const STAGE_POPOVER_ID = 'dc-stage-filter-popover';
  const ADD_FILTER_STAGE_ITEM_ID = 'dc-add-filter-stage-item';
  const LAST_ATTEMPT_PILL_ID = 'dc-last-attempt-pill';
  const LAST_ATTEMPT_POPOVER_ID = 'dc-last-attempt-popover';
  const ADD_FILTER_ATTEMPT_ITEM_ID = 'dc-add-filter-attempt-item';
  const STORAGE_KEY = 'dcExportFieldConfigV3';
  const LEGACY_STORAGE_KEY = 'dcExportFieldConfigV2';
  const PRESETS_STORAGE_KEY = 'dcFilterPresetsV1';
  const APPT_PRESETS_STORAGE_KEY = 'dcAppointmentFilterPresetsV1';
  const STAGE_EXCLUSIONS_STORAGE_KEY = 'dcStageExclusionsV1';
  const APPT_STAGE_EXCLUSIONS_STORAGE_KEY = 'dcApptStageExclusionsV1';
  const LAST_ATTEMPT_STORAGE_KEY = 'dcLastAttemptFilterV1';
  const BRIDGE_VERSION = (() => {
    try {
      return chrome.runtime?.getManifest?.()?.version || '0.2.0';
    } catch {
      return '0.2.0';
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

  const LEAD_STAGES = [
    { key: 'lead', label: 'Lead' },
    { key: 'engaged', label: 'Engaged' },
    { key: 'snoozed', label: 'Snoozed' },
    { key: 'visit', label: 'Visit' },
    { key: 'appraisal', label: 'Appraisal' },
    { key: 'proposal', label: 'Proposal' },
    { key: 'sold', label: 'Sold' },
    { key: 'delivered', label: 'Delivered' },
    { key: 'dead', label: 'Dead' },
    { key: 'none', label: 'No Stage' }
  ];
  const LEAD_STAGE_KEYS = new Set(LEAD_STAGES.map((s) => s.key));
  const ACTIVE_ONLY_EXCLUDED = ['dead', 'delivered', 'sold', 'snoozed'];

  let exportConfigs = {
    leads: getDefaultConfig('leads'),
    appointments: getDefaultConfig('appointments')
  };
  let featureFlags = {
    enableExport: false,
    enableStageFilter: false,
    enableFilterPresets: false
  };

  async function loadFeatureFlags() {
    if (!hasValidRuntime()) return featureFlags;
    try {
      const res = await chrome.runtime.sendMessage({ type: 'DC_GET_FEATURE_FLAGS' });
      if (res?.ok) {
        featureFlags = {
          enableExport: Boolean(res.enableExport),
          enableStageFilter: Boolean(res.enableStageFilter),
          enableFilterPresets: Boolean(res.enableFilterPresets)
        };
      }
    } catch {
      // keep safe defaults (all false)
    }
    return featureFlags;
  }

  let savedFilterPresetsByView = { leads: [], appointments: [] };
  const getPresetsScope = () => (getCurrentViewType() === 'appointments' ? 'appointments' : 'leads');
  const getActivePresets = (scope = getPresetsScope()) => savedFilterPresetsByView[scope] || [];
  const setActivePresets = (list, scope = getPresetsScope()) => {
    savedFilterPresetsByView[scope] = Array.isArray(list) ? list : [];
  };
  let activeExcludedStagesByView = { leads: [], appointments: [] };
  let activeLastAttemptFilter = null;
  let stageExclusionsSyncedByView = { leads: false, appointments: false };
  const getActiveExcludedStages = (scope = getPresetsScope()) =>
    activeExcludedStagesByView[scope] || [];
  const setActiveExcludedStages = (list, scope = getPresetsScope()) => {
    activeExcludedStagesByView[scope] = normalizeExcludedStages(list);
  };

  function normalizeLastAttemptFilter(raw) {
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
  }

  function formatLastAttemptLabel(filter = activeLastAttemptFilter) {
    const clean = normalizeLastAttemptFilter(filter);
    if (!clean) return '';
    if (clean.mode === 'never') return 'Never attempted';
    if (clean.unit === 'today') {
      return clean.mode === 'older' ? 'Before today' : 'Today';
    }
    const unitShort = clean.unit === 'hours' ? 'h' : 'd';
    if (clean.mode === 'older') {
      return clean.unit === 'hours'
        ? `${clean.amount}h+ ago`
        : `${clean.amount}+ ${clean.amount === 1 ? 'day' : 'days'} ago`;
    }
    return `Within ${clean.amount}${unitShort}`;
  }

  function normalizeExcludedStages(raw) {
    const set = new Set();
    if (Array.isArray(raw)) {
      for (const s of raw) {
        const key = typeof s === 'string' ? s.trim().toLowerCase() : '';
        if (key && LEAD_STAGE_KEYS.has(key)) set.add(key);
      }
      return Array.from(set);
    }
    if (raw && typeof raw === 'object') {
      if (Array.isArray(raw.excludedStages)) {
        for (const s of raw.excludedStages) {
          const key = typeof s === 'string' ? s.trim().toLowerCase() : '';
          if (key && LEAD_STAGE_KEYS.has(key)) set.add(key);
        }
      }
      if (raw.dead) set.add('dead');
      if (raw.delivered) {
        set.add('delivered');
        set.add('sold');
      }
      if (raw.snoozed) set.add('snoozed');
    }
    return Array.from(set);
  }

  function countActiveStageExclusions(excluded = getActiveExcludedStages()) {
    return Array.isArray(excluded) ? excluded.length : 0;
  }

  function getIncludedStages(excluded = getActiveExcludedStages()) {
    const exclSet = new Set(normalizeExcludedStages(excluded));
    return LEAD_STAGES.filter((s) => !exclSet.has(s.key));
  }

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

  const MAX_SAVED_PRESETS = 50;

  function sanitizeLoadedPresets(rawList) {
    if (!Array.isArray(rawList)) return [];
    const clean = [];
    for (const p of rawList) {
      if (!p || typeof p !== 'object' || typeof p.name !== 'string') continue;
      const name = p.name.trim().slice(0, 64);
      if (!name) continue;
      clean.push({
        id: typeof p.id === 'string' && p.id.trim() ? p.id.trim().slice(0, 80) : `preset-${clean.length}-${Date.now()}`,
        name,
        filters: p.filters && typeof p.filters === 'object' ? p.filters : {},
        activeFilters: Array.isArray(p.activeFilters) ? p.activeFilters.slice(0, 32) : undefined,
        rollingDate: typeof p.rollingDate === 'string' ? p.rollingDate : 'keep',
        excludedStages: normalizeExcludedStages(p.excludedStages ?? p.stageExclusions),
        lastAttemptFilter: normalizeLastAttemptFilter(p.lastAttemptFilter),
        hiddenInMenu: Boolean(p.hiddenInMenu),
        createdAt: typeof p.createdAt === 'string' ? p.createdAt : new Date().toISOString()
      });
      if (clean.length >= MAX_SAVED_PRESETS) break;
    }
    return clean;
  }

  async function loadConfig() {
    if (!hasValidRuntime() || !chrome.storage?.local) return;
    try {
      const data = await chrome.storage.local.get([
        STORAGE_KEY,
        LEGACY_STORAGE_KEY,
        PRESETS_STORAGE_KEY,
        APPT_PRESETS_STORAGE_KEY,
        STAGE_EXCLUSIONS_STORAGE_KEY,
        APPT_STAGE_EXCLUSIONS_STORAGE_KEY,
        LAST_ATTEMPT_STORAGE_KEY
      ]);
      const v3 = data?.[STORAGE_KEY];
      const legacy = data?.[LEGACY_STORAGE_KEY];
      exportConfigs = {
        leads: normalizeConfig(v3?.leads || legacy, 'leads'),
        appointments: normalizeConfig(v3?.appointments, 'appointments')
      };
      savedFilterPresetsByView = {
        leads: sanitizeLoadedPresets(data?.[PRESETS_STORAGE_KEY]),
        appointments: sanitizeLoadedPresets(data?.[APPT_PRESETS_STORAGE_KEY])
      };
      activeExcludedStagesByView = {
        leads: normalizeExcludedStages(data?.[STAGE_EXCLUSIONS_STORAGE_KEY]),
        appointments: normalizeExcludedStages(data?.[APPT_STAGE_EXCLUSIONS_STORAGE_KEY])
      };
      activeLastAttemptFilter = normalizeLastAttemptFilter(data?.[LAST_ATTEMPT_STORAGE_KEY]);
    } catch {
      exportConfigs = {
        leads: getDefaultConfig('leads'),
        appointments: getDefaultConfig('appointments')
      };
      savedFilterPresetsByView = { leads: [], appointments: [] };
      activeExcludedStagesByView = { leads: [], appointments: [] };
      activeLastAttemptFilter = null;
    }
  }

  async function saveConfig() {
    if (!hasValidRuntime() || !chrome.storage?.local) return false;
    try {
      await chrome.storage.local.set({ [STORAGE_KEY]: exportConfigs });
      return true;
    } catch {
      return false;
    }
  }

  async function saveFilterPresets(scope = getPresetsScope()) {
    if (!hasValidRuntime() || !chrome.storage?.local) return false;
    try {
      const storageKey = scope === 'appointments' ? APPT_PRESETS_STORAGE_KEY : PRESETS_STORAGE_KEY;
      const bounded = getActivePresets(scope).slice(0, MAX_SAVED_PRESETS);
      await chrome.storage.local.set({ [storageKey]: bounded });
      setActivePresets(bounded, scope);
      return true;
    } catch {
      return false;
    }
  }

  async function saveStageExclusions(scope = getPresetsScope()) {
    if (!hasValidRuntime() || !chrome.storage?.local) return false;
    try {
      const storageKey =
        scope === 'appointments' ? APPT_STAGE_EXCLUSIONS_STORAGE_KEY : STAGE_EXCLUSIONS_STORAGE_KEY;
      await chrome.storage.local.set({
        [storageKey]: { excludedStages: getActiveExcludedStages(scope) }
      });
      return true;
    } catch {
      return false;
    }
  }

  async function saveLastAttemptFilter() {
    if (!hasValidRuntime() || !chrome.storage?.local) return false;
    try {
      await chrome.storage.local.set({
        [LAST_ATTEMPT_STORAGE_KEY]: activeLastAttemptFilter
      });
      return true;
    } catch {
      return false;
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
        background: var(--color-overlay, rgba(0, 0, 0, 0.66));
        display: grid;
        place-items: center;
        padding: 24px;
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif;
        color: var(--color-text-dropdown, #FCFCFC);
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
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
        background: var(--color-modal-background, #2A2C32);
        color: var(--color-text-dropdown, #FCFCFC);
        border: 1px solid var(--color-border, #36383F);
        border-radius: 8px;
        box-shadow: 0 24px 38px 3px rgba(0, 0, 0, 0.24);
        overflow: hidden;
      }
      .dc-em-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        min-height: 60px;
        padding: 14px 20px;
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
        gap: 10px;
        min-width: 0;
      }
      .dc-em-title-stack {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .dc-em-title {
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif !important;
        font-size: 18px !important;
        line-height: 22px !important;
        font-weight: 600 !important;
        color: var(--color-text-dropdown, #FCFCFC);
      }
      .dc-em-sub {
        font-size: 12px;
        line-height: 16px;
        color: var(--color-text-lighter, #9B9B9B);
      }
      .dc-em-icon-btn {
        width: 34px;
        height: 34px;
        min-width: 0 !important;
        padding: 0 !important;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--color-text-lighter, #9B9B9B) !important;
        font-size: 16px !important;
        display: inline-grid;
        place-items: center;
        cursor: pointer;
        transition: background-color 140ms ease, color 140ms ease;
      }
      .dc-em-icon-btn:hover {
        background: var(--color-list-item-hover, #36383F);
        color: var(--color-text-dropdown, #FCFCFC) !important;
      }
      .dc-em-icon-btn:focus-visible {
        outline: 2px solid var(--color-primary-bright, #7864AF);
        outline-offset: 2px;
      }

      .dc-em-divider { height: 1px; background: var(--color-border, #36383F); flex-shrink: 0; }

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
          border-top: 1px solid var(--color-border, #36383F);
        }
      }
      .dc-em-pane {
        display: flex;
        flex-direction: column;
        min-height: 0;
        overflow: hidden;
      }
      .dc-em-pane.right {
        border-left: 1px solid var(--color-border, #36383F);
      }
      .dc-em-pane-top {
        padding: 12px 16px;
        border-bottom: 1px solid var(--color-border, #36383F);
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
        min-width: 0 !important;
        padding: 0 10px !important;
        border: 0;
        border-radius: 5px;
        background: transparent;
        color: var(--color-text-dropdown, #FCFCFC) !important;
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif !important;
        font-size: 12px !important;
        font-weight: 600 !important;
        text-transform: none !important;
        cursor: pointer;
        transition: background-color 140ms ease;
      }
      .dc-em-mini-btn:hover { background: var(--color-list-item-hover, #36383F); }
      .dc-em-mini-btn:focus-visible { outline: 2px solid var(--color-primary-bright, #7864AF); outline-offset: -2px; }
      .dc-em-mini-btn.active {
        background: var(--color-button-ui, #4E3C81);
        color: var(--color-primary-button-text, #FCFCFC) !important;
      }
      .dc-em-mini-btn.active:hover { background: var(--color-primary-hover, #5A469B); }
      .dc-em-tag.empty {
        background: var(--color-background-subtle, #36383F);
        color: var(--color-text-lighter, #9B9B9B);
      }

      .dc-em-search-wrap {
        position: relative;
        width: 100%;
        display: flex;
        align-items: center;
      }
      .dc-em-search-icon {
        position: absolute;
        left: 11px;
        width: 14px;
        height: 14px;
        color: var(--color-input-placeholder, #8B909C);
        pointer-events: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .dc-em-search-icon svg {
        width: 14px;
        height: 14px;
        fill: currentColor;
      }
      .dc-em-search {
        width: 100%;
        min-height: 38px;
        padding: 0 34px 0 34px;
        border: 1px solid var(--color-border-dropdown, #474A52);
        border-radius: 6px;
        background: var(--color-background-input, #36383F);
        color: var(--color-text-dropdown, #FCFCFC);
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif !important;
        font-size: 14px !important;
        outline: none;
        box-sizing: border-box;
        transition: border-color 140ms ease;
      }
      .dc-em-search::-webkit-search-cancel-button {
        -webkit-appearance: none;
        appearance: none;
      }
      .dc-em-search::placeholder { color: var(--color-input-placeholder, #8B909C); }
      .dc-em-search:focus { border-color: var(--color-primary-bright, #7864AF); }
      .dc-em-search-clear {
        position: absolute;
        right: 6px;
        width: 24px;
        height: 24px;
        min-width: 0 !important;
        padding: 0 !important;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: var(--color-text-lighter, #9B9B9B) !important;
        font-size: 13px !important;
        line-height: 1 !important;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .dc-em-search-clear[hidden] { display: none; }
      .dc-em-search-clear:hover {
        background: var(--color-list-item-dark-hover, #474A52);
        color: var(--color-text-dropdown, #FCFCFC) !important;
      }
      .dc-em-search-clear:focus-visible {
        outline: 2px solid var(--color-primary-bright, #7864AF);
        outline-offset: -1px;
      }

      .dc-em-scroll {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
      }
      .dc-em-section-label {
        font-size: 13px;
        font-weight: 600;
        color: var(--color-text-dropdown, #FCFCFC);
        white-space: nowrap;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .dc-em-spinner {
        width: 12px;
        height: 12px;
        border: 2px solid rgba(255, 255, 255, 0.22);
        border-top-color: var(--color-primary-bright, #7864AF);
        border-radius: 50%;
        display: inline-block;
        flex-shrink: 0;
        animation: dcEmSpin 0.75s linear infinite;
      }
      @keyframes dcEmSpin {
        to { transform: rotate(360deg); }
      }
      .dc-em-selected-row {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: 40px;
        padding: 6px 12px 6px 16px;
        cursor: grab;
        user-select: none;
        border-top: 2px solid transparent;
        border-bottom: 2px solid transparent;
        transition: background-color 140ms ease, border-color 140ms ease;
      }
      .dc-em-selected-row:active { cursor: grabbing; }
      .dc-em-selected-row:hover { background: var(--color-list-item-hover, #36383F); }
      .dc-em-selected-row.is-drop-before {
        border-top-color: var(--color-primary-bright, #7864AF);
        background: var(--color-list-item-hover, #36383F);
      }
      .dc-em-selected-row.is-drop-after {
        border-bottom-color: var(--color-primary-bright, #7864AF);
        background: var(--color-list-item-hover, #36383F);
      }
      .dc-em-pane.is-drop-target {
        background: rgba(120, 100, 175, 0.08);
      }
      .dc-em-pane.is-remove-target {
        background: rgba(255, 76, 92, 0.07);
      }
      .dc-em-row-label { flex: 1; font-size: 13px; font-weight: 500; color: var(--color-text-dropdown, #FCFCFC); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .dc-em-remove {
        width: 28px;
        height: 28px;
        min-width: 0 !important;
        padding: 0 !important;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--color-text-lighter, #9B9B9B) !important;
        cursor: pointer;
        display: inline-grid;
        place-items: center;
        font-size: 12px !important;
      }
      .dc-em-remove:hover {
        background: var(--color-list-item-dark-hover, #474A52);
        color: var(--color-red, #FF4C5C) !important;
      }
      .dc-em-remove:focus-visible { outline: 2px solid var(--color-primary-bright, #7864AF); outline-offset: -2px; }

      .dc-em-group-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        min-height: 42px;
        padding-right: 8px;
        transition: background-color 140ms ease;
      }
      .dc-em-group-row:hover { background: var(--color-list-item-hover, #36383F); }
      .dc-em-group-btn {
        flex: 1;
        min-height: 42px;
        min-width: 0 !important;
        padding: 8px 8px 8px 16px !important;
        border: 0;
        background: transparent;
        color: var(--color-text-dropdown, #FCFCFC) !important;
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif !important;
        font-size: 13px !important;
        font-weight: 600 !important;
        text-transform: none !important;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        cursor: pointer;
        text-align: left;
      }
      .dc-em-group-btn:focus-visible { outline: 2px solid var(--color-primary-bright, #7864AF); outline-offset: -2px; }
      .dc-em-group-left { display: flex; align-items: center; gap: 8px; }
      .dc-em-tag {
        font-size: 11px;
        line-height: 16px;
        font-weight: 600;
        padding: 1px 6px;
        border-radius: 4px;
        background: var(--color-background-subtle, #36383F);
        color: var(--color-text-lighter, #9B9B9B);
      }
      .dc-em-tag.active {
        background: var(--color-button-ui, #4E3C81);
        color: var(--color-primary-button-text, #FCFCFC);
      }
      .dc-em-tag.pii {
        background: var(--dc-theme-warning-subtle, #5f4106);
        color: var(--dc-theme-warning-muted, #eea210);
      }

      .dc-em-field-row {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 38px;
        padding: 5px 16px 5px 28px;
        cursor: pointer;
        user-select: none;
        transition: background-color 140ms ease;
      }
      .dc-em-field-row:hover { background: var(--color-list-item-hover, #36383F); }
      .dc-em-field-row.locked { opacity: 0.45; cursor: not-allowed; }
      .dc-em-field-row input[type="checkbox"] {
        accent-color: var(--dc-theme-primary-default, var(--color-button-ui-inverted, #624BA1));
        width: 16px;
        height: 16px;
      }
      .dc-em-field-key {
        font-family: inherit;
        font-size: 12px;
        color: var(--color-text-lighter, #9B9B9B);
        flex-shrink: 0;
      }
      .dc-em-empty { padding: 16px; font-size: 13px; color: var(--color-text-lighter, #9B9B9B); }

      .dc-em-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 14px 20px;
        border-top: 1px solid var(--color-border, #36383F);
        flex-shrink: 0;
      }
      .dc-em-footer-actions {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      .dc-em-ghost-btn {
        height: 40px;
        min-height: 40px;
        min-width: 0 !important;
        padding: 0 20px !important;
        border: 0;
        border-radius: 6px;
        background: var(--color-background-subtle, #36383F);
        color: var(--color-text-dropdown, #FCFCFC) !important;
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif !important;
        font-size: 15px !important;
        font-weight: 600 !important;
        text-transform: none !important;
        cursor: pointer;
        transition: background-color 140ms ease;
      }
      .dc-em-ghost-btn:hover { background: var(--color-list-item-dark-hover, #474A52); }
      .dc-em-ghost-btn:focus-visible { outline: 2px solid var(--color-primary-bright, #7864AF); outline-offset: 2px; }
      .dc-em-primary-btn {
        height: 40px;
        min-height: 40px;
        min-width: 0 !important;
        padding: 0 20px !important;
        border: 0;
        border-radius: 6px;
        background: var(--color-button-ui, #4E3C81);
        color: var(--color-primary-button-text, #FCFCFC) !important;
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif !important;
        font-size: 15px !important;
        font-weight: 600 !important;
        text-transform: none !important;
        cursor: pointer;
        transition: background-color 140ms ease;
      }
      .dc-em-primary-btn:hover { background: var(--color-primary-hover, #5A469B); }
      .dc-em-primary-btn:focus-visible { outline: 2px solid var(--color-primary-bright, #7864AF); outline-offset: 2px; }

      @media (prefers-reduced-motion: reduce) {
        #${EXPORT_MENU_ID} *, #${PRESETS_MODAL_ID} * { transition-duration: 0.001ms !important; }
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
    const presetsBackdrop = document.getElementById(PRESETS_MODAL_ID);
    if (presetsBackdrop) presetsBackdrop.remove();
    closeStagePopover();
    closeLastAttemptPopover();
    closePresetsPopover();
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

    // Native DriveCentric header (clean title/subtitle + close button)
    const header = document.createElement('div');
    header.className = 'dc-em-header';

    const brand = document.createElement('div');
    brand.className = 'dc-em-brand';
    const stack = document.createElement('div');
    stack.className = 'dc-em-title-stack';
    const title = document.createElement('div');
    title.className = 'dc-em-title';
    title.textContent = 'Export Columns';
    stack.append(title);
    brand.append(stack);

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

    const searchWrap = document.createElement('div');
    searchWrap.className = 'dc-em-search-wrap';

    const searchIcon = document.createElement('span');
    searchIcon.className = 'dc-em-search-icon';
    searchIcon.setAttribute('aria-hidden', 'true');
    searchIcon.appendChild(
      createSvgIcon(
        'M416 208c0 45.9-14.9 88.3-40 122.7L502.6 457.4c12.5 12.5 12.5 32.8 0 45.3s-32.8 12.5-45.3 0L330.7 376c-34.4 25.2-76.8 40-122.7 40C93.1 416 0 322.9 0 208S93.1 0 208 0S416 93.1 416 208zM208 352a144 144 0 1 0 0-288 144 144 0 1 0 0 288z',
        '0 0 512 512'
      )
    );

    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'dc-em-search';
    searchInput.placeholder = 'Search fields...';

    const searchClearBtn = document.createElement('button');
    searchClearBtn.type = 'button';
    searchClearBtn.className = 'dc-em-search-clear';
    searchClearBtn.textContent = '✕';
    searchClearBtn.setAttribute('aria-label', 'Clear search');
    searchClearBtn.hidden = true;
    searchClearBtn.addEventListener('click', () => {
      searchInput.value = '';
      searchClearBtn.hidden = true;
      renderAll();
      searchInput.focus();
    });

    searchInput.addEventListener('input', () => {
      searchClearBtn.hidden = !searchInput.value;
      renderAll();
    });

    searchWrap.append(searchIcon, searchInput, searchClearBtn);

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
    leftTop.append(searchWrap, leftBar);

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
    let draggedKeys = null; // string[]
    let draggedSource = null; // 'catalog' | 'selected'

    function clearExportDropIndicators() {
      selectedScroll.querySelectorAll('.dc-em-selected-row').forEach((el) => {
        el.classList.remove('is-drop-before', 'is-drop-after');
      });
      rightPane.classList.remove('is-drop-target');
      leftPane.classList.remove('is-remove-target');
    }

    async function moveOrInsertSelectedColumn(fromKeys, targetKey, dropAfter) {
      const list = Array.isArray(fromKeys) ? fromKeys : fromKeys ? [fromKeys] : [];
      const validKeys = [];
      const seenKeys = new Set();
      for (const k of list) {
        if (!k || seenKeys.has(k)) continue;
        const meta = FIELD_BY_KEY.get(k);
        if (!meta || meta.pii) continue;
        seenKeys.add(k);
        validKeys.push(k);
      }
      if (validKeys.length === 0) return;

      const movedCols = [];
      for (const k of validKeys) {
        const idx = viewConfig.columns.findIndex((c) => c.key === k);
        if (idx !== -1) {
          const [col] = viewConfig.columns.splice(idx, 1);
          col.enabled = true;
          movedCols.push(col);
        }
      }
      if (movedCols.length === 0) return;

      if (!targetKey || seenKeys.has(targetKey)) {
        viewConfig.columns.push(...movedCols);
      } else {
        const toIdx = viewConfig.columns.findIndex((c) => c.key === targetKey);
        if (toIdx === -1) {
          viewConfig.columns.push(...movedCols);
        } else {
          viewConfig.columns.splice(dropAfter ? toIdx + 1 : toIdx, 0, ...movedCols);
        }
      }
      await saveConfig();
      renderAll();
    }

    // Drop on right pane empty space -> append dragged catalog/group/selected items to end
    rightPane.addEventListener('dragover', (e) => {
      if (!draggedKeys || draggedKeys.length === 0) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      if (!(e.target instanceof Element && e.target.closest('.dc-em-selected-row'))) {
        selectedScroll.querySelectorAll('.dc-em-selected-row').forEach((el) => {
          el.classList.remove('is-drop-before', 'is-drop-after');
        });
        rightPane.classList.add('is-drop-target');
      }
    });
    rightPane.addEventListener('dragleave', (e) => {
      if (!rightPane.contains(e.relatedTarget)) {
        rightPane.classList.remove('is-drop-target');
      }
    });
    rightPane.addEventListener('drop', async (e) => {
      if (e.target instanceof Element && e.target.closest('.dc-em-selected-row')) return;
      e.preventDefault();
      const fromKeys = draggedKeys;
      draggedKeys = null;
      draggedSource = null;
      clearExportDropIndicators();
      if (!e.isTrusted || !fromKeys?.length) return;
      await moveOrInsertSelectedColumn(fromKeys, null, true);
    });

    // Drop from right pane onto left pane -> remove column from selected order
    leftPane.addEventListener('dragover', (e) => {
      if (!draggedKeys?.length || draggedSource !== 'selected') return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      leftPane.classList.add('is-remove-target');
    });
    leftPane.addEventListener('dragleave', (e) => {
      if (!leftPane.contains(e.relatedTarget)) {
        leftPane.classList.remove('is-remove-target');
      }
    });
    leftPane.addEventListener('drop', async (e) => {
      if (!draggedKeys?.length || draggedSource !== 'selected') return;
      e.preventDefault();
      const fromKeys = draggedKeys;
      draggedKeys = null;
      draggedSource = null;
      clearExportDropIndicators();
      if (!e.isTrusted || !fromKeys.length) return;
      let changed = false;
      for (const k of fromKeys) {
        const col = viewConfig.columns.find((c) => c.key === k);
        if (col && col.enabled) {
          col.enabled = false;
          changed = true;
        }
      }
      if (changed) {
        await saveConfig();
        renderAll();
      }
    });

    function renderSelectedPane() {
      const prevScrollTop = selectedScroll.scrollTop;
      selectedScroll.textContent = '';
      const activeCols = getActiveColumns(viewType);
      rightLabel.textContent = `Selected order (${activeCols.length})`;

      if (activeCols.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'dc-em-empty';
        empty.textContent = 'No columns selected. Click or drag fields from the left.';
        selectedScroll.appendChild(empty);
        return;
      }

      activeCols.forEach((col) => {
        const meta = FIELD_BY_KEY.get(col.key);
        if (!meta) return;

        const row = document.createElement('div');
        row.className = 'dc-em-selected-row';
        row.draggable = true;
        row.dataset.key = col.key;

        row.addEventListener('dragstart', (e) => {
          if (!e.isTrusted || (e.target instanceof Element && e.target.closest('button'))) {
            e.preventDefault();
            return;
          }
          draggedKeys = [col.key];
          draggedSource = 'selected';
          row.style.opacity = '0.35';
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', col.key);
          }
        });
        row.addEventListener('dragend', () => {
          draggedKeys = null;
          draggedSource = null;
          row.style.opacity = '1';
          clearExportDropIndicators();
        });
        row.addEventListener('dragover', (e) => {
          if (!draggedKeys?.length || (draggedKeys.length === 1 && draggedKeys[0] === col.key)) return;
          e.preventDefault();
          e.stopPropagation();
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
          rightPane.classList.remove('is-drop-target');
          const rect = row.getBoundingClientRect();
          const dropAfter = e.clientY > rect.top + rect.height / 2;
          selectedScroll.querySelectorAll('.dc-em-selected-row').forEach((el) => {
            if (el !== row) el.classList.remove('is-drop-before', 'is-drop-after');
          });
          row.classList.toggle('is-drop-before', !dropAfter);
          row.classList.toggle('is-drop-after', dropAfter);
        });
        row.addEventListener('dragleave', (e) => {
          if (!row.contains(e.relatedTarget)) {
            row.classList.remove('is-drop-before', 'is-drop-after');
          }
        });
        row.addEventListener('drop', async (e) => {
          e.preventDefault();
          e.stopPropagation();
          const rect = row.getBoundingClientRect();
          const dropAfter = e.clientY > rect.top + rect.height / 2;
          const fromKeys = draggedKeys;
          const toKey = col.key;
          draggedKeys = null;
          draggedSource = null;
          clearExportDropIndicators();
          if (!e.isTrusted || !fromKeys?.length) return;
          if (fromKeys.length === 1 && fromKeys[0] === toKey) return;
          await moveOrInsertSelectedColumn(fromKeys, toKey, dropAfter);
        });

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

        row.append(label, removeBtn);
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
        leftLabel.replaceChildren(document.createTextNode('Active fields'));
        const spinner = document.createElement('span');
        spinner.className = 'dc-em-spinner';
        spinner.setAttribute('aria-label', 'Scanning active fields');
        leftLabel.appendChild(spinner);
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
        if (!isPiiGroup) {
          groupRow.draggable = true;
          groupRow.addEventListener('dragstart', (e) => {
            if (!e.isTrusted || (e.target instanceof Element && e.target.closest('.dc-em-mini-btn'))) {
              e.preventDefault();
              return;
            }
            const groupKeys = groupFields.filter((f) => !f.pii).map((f) => f.key);
            if (!groupKeys.length) {
              e.preventDefault();
              return;
            }
            draggedKeys = groupKeys;
            draggedSource = 'catalog';
            groupRow.style.opacity = '0.45';
            if (e.dataTransfer) {
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', groupKeys.join(','));
            }
          });
          groupRow.addEventListener('dragend', () => {
            draggedKeys = null;
            draggedSource = null;
            groupRow.style.opacity = '1';
            clearExportDropIndicators();
          });
        }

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
            if (!lockedPii) {
              row.draggable = true;
              row.addEventListener('dragstart', (e) => {
                if (!e.isTrusted) {
                  e.preventDefault();
                  return;
                }
                draggedKeys = [meta.key];
                draggedSource = 'catalog';
                row.style.opacity = '0.45';
                if (e.dataTransfer) {
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', meta.key);
                }
              });
              row.addEventListener('dragend', () => {
                draggedKeys = null;
                draggedSource = null;
                row.style.opacity = '1';
                clearExportDropIndicators();
              });
            }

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

  const ROLLING_DATE_OPTIONS = [
    { value: 'keep', label: 'Keep specific dates' },
    { value: 'today', label: 'Today (rolling)' },
    { value: 'last-7d', label: 'Last 7 days' },
    { value: 'rolling-days:14', label: 'Last 14 days' },
    { value: 'rolling-days:15', label: 'Last 15 days' },
    { value: 'last-30d', label: 'Last 30 days' },
    { value: 'rolling-days:60', label: 'Last 60 days' },
    { value: 'last-90d', label: 'Last 90 days' },
    { value: 'rolling-months:3', label: 'Last 3 months' },
    { value: 'last-6m', label: 'Last 6 months' },
    { value: 'this-month', label: 'This month' },
    { value: 'last-month', label: 'Last month' },
    { value: 'rolling-custom', label: 'Rolling: Custom last N days…' },
    { value: 'clear', label: 'No date filter' }
  ];

  const APPT_ROLLING_DATE_OPTIONS = [
    { value: 'keep', label: 'Keep specific dates' },
    { value: 'appt-today', label: 'Today' },
    { value: 'appt-yesterday', label: 'Yesterday' },
    { value: 'appt-tomorrow', label: 'Tomorrow' },
    { value: 'appt-this-week', label: 'This Week' },
    { value: 'appt-last-week', label: 'Last Week' },
    { value: 'appt-next-week', label: 'Next Week' },
    { value: 'last-7d', label: 'Last 7 days' },
    { value: 'rolling-days:15', label: 'Last 15 days' },
    { value: 'last-30d', label: 'Last 30 days' },
    { value: 'rolling-months:3', label: 'Last 3 months' },
    { value: 'rolling-custom', label: 'Rolling: Custom last N days…' },
    { value: 'clear', label: "Don't change date" }
  ];

  function formatRollingDateLabel(value) {
    if (!value || value === 'keep' || value === 'clear') return '';
    const found =
      ROLLING_DATE_OPTIONS.find((o) => o.value === value) ||
      APPT_ROLLING_DATE_OPTIONS.find((o) => o.value === value);
    if (found) return found.label.replace(/\s*\(rolling\)$/i, '');
    const dMatch = String(value).match(/^rolling-days:(\d+)$/);
    if (dMatch) {
      const n = Number(dMatch[1]);
      return `Last ${n} ${n === 1 ? 'day' : 'days'}`;
    }
    const mMatch = String(value).match(/^rolling-months:(\d+)$/);
    if (mMatch) {
      const n = Number(mMatch[1]);
      return `Last ${n} ${n === 1 ? 'month' : 'months'}`;
    }
    return '';
  }

  function computeCustomDateSpanDays(snapshot, isLeadsView) {
    if (!snapshot?.filters) return null;
    if (isLeadsView) {
      const d = snapshot.filters.date;
      if (!d || !d.dateFrom || !d.dateTo) return null;
      const ident = String(d.identifier || '').trim().toLowerCase();
      if (ident && ident !== 'custom') return null;
      const d1 = new Date(d.dateFrom);
      const d2 = new Date(d.dateTo);
      if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return null;
      // Leads endDate is exclusive next-day midnight, so diff in days IS the inclusive calendar day count.
      const diffDays = Math.round(Math.abs(d2.getTime() - d1.getTime()) / 86400000);
      return diffDays >= 1 && diffDays <= 730 ? diffDays : null;
    }
    const ad = snapshot.filters.appointmentDate;
    if (!ad || ad.type !== 'Custom' || !ad.startDate || !ad.endDate) return null;
    const d1 = new Date(ad.startDate);
    const d2 = new Date(ad.endDate);
    if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return null;
    // Appointments endDate is inclusive, so add 1 calendar day when start and end are on different midnight dates.
    const startDay = new Date(d1.getFullYear(), d1.getMonth(), d1.getDate());
    const endDay = new Date(d2.getFullYear(), d2.getMonth(), d2.getDate());
    const diffDays = Math.round(Math.abs(endDay.getTime() - startDay.getTime()) / 86400000) + 1;
    return diffDays >= 1 && diffDays <= 730 ? diffDays : null;
  }

  const QUICK_DATE_CHIPS = [
    { value: 'last-7d', label: 'Last 7d' },
    { value: 'last-30d', label: 'Last 30d' },
    { value: 'last-90d', label: 'Last 90d' },
    { value: 'last-6m', label: 'Last 6 mo' },
    { value: 'this-month', label: 'This Month' },
    { value: 'last-month', label: 'Last Month' },
    { value: 'clear', label: 'Clear Date' }
  ];

  function updatePresetsButtonLabel() {
    const btn = document.getElementById(PRESETS_BTN_ID);
    if (!btn) return;
    btn.textContent = 'Presets ▾';
  }

  function formatStagePillLabel(excluded = getActiveExcludedStages()) {
    const clean = normalizeExcludedStages(excluded);
    if (clean.length === 0) return '';
    const included = getIncludedStages(clean);
    if (included.length === 1) return included[0].label;
    return `${included.length} Stage(s)`;
  }

  function findAddFilterAnchor() {
    const candidates = document.querySelectorAll(
      'button, [role="button"], [class*="add-filter"], [class*="filter"] button'
    );
    for (const el of candidates) {
      if (el.id === STAGE_PILL_ID || el.closest(`#${STAGE_PILL_ID}`)) continue;
      if (el.children.length > 3) continue;
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!/^\+?\s*add\s+filter$/i.test(text)) continue;
      if (!el.getClientRects().length) continue;
      let anchor = el;
      // Walk up through Angular custom-element wrappers (e.g. drc-chip -> drc-dropdown-button)
      // until anchor.parentElement is the horizontal flex chip row (e.g. .appointment-filters__buttons).
      for (let depth = 0; depth < 3 && anchor.parentElement; depth += 1) {
        const parent = anchor.parentElement;
        const parentStyle = window.getComputedStyle(parent);
        if (
          (parentStyle.display === 'flex' || parentStyle.display === 'inline-flex') &&
          parentStyle.flexDirection !== 'column'
        ) {
          break;
        }
        if (parent.tagName.includes('-') && parent.parentElement) {
          anchor = parent;
        } else {
          break;
        }
      }
      return anchor;
    }
    return null;
  }

  let activePopoverCleanup = null;

  function closeStagePopover() {
    if (activePopoverCleanup) {
      const fn = activePopoverCleanup;
      activePopoverCleanup = null;
      fn();
    }
    const existing = document.getElementById(STAGE_POPOVER_ID);
    if (existing) existing.remove();
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';
  // Bold Font Awesome times-circle path (matches DriveCentric's native filter chip clear icon)
  const FA_CIRCLE_XMARK_D =
    'M256 8C119 8 8 119 8 256s111 248 248 248 248-111 248-248S393 8 256 8z' +
    'm121.6 313.1c4.7 4.7 4.7 12.3 0 17L338 377.6c-4.7 4.7-12.3 4.7-17 0L256 312l-65.1 65.6' +
    'c-4.7 4.7-12.3 4.7-17 0L134.4 338c-4.7-4.7-4.7-12.3 0-17l65.6-65-65.6-65.1' +
    'c-4.7-4.7-4.7-12.3 0-17l39.6-39.6c4.7-4.7 12.3-4.7 17 0l65 65.7 65.1-65.6' +
    'c4.7-4.7 12.3-4.7 17 0l39.6 39.6c4.7 4.7 4.7 12.3 0 17L312 256l65.6 65.1z';
  const FA_SQUARE_CHECK_D =
    'M64 32C28.7 32 0 60.7 0 96V416c0 35.3 28.7 64 64 64H384' +
    'c35.3 0 64-28.7 64-64V96c0-35.3-28.7-64-64-64H64z' +
    'M337 209L209 337c-9.4 9.4-24.6 9.4-33.9 0l-64-64' +
    'c-9.4-9.4-9.4-24.6 0-33.9s24.6-9.4 33.9 0l47 47 111-111' +
    'c9.4-9.4 24.6-9.4 33.9 0s9.4 24.6 0 33.9z';
  const FA_SQUARE_EMPTY_D =
    'M384 80c8.8 0 16 7.2 16 16V416c0 8.8-7.2 16-16 16H64' +
    'c-8.8 0-16-7.2-16-16V96c0-8.8 7.2-16 16-16H384z' +
    'M64 32C28.7 32 0 60.7 0 96V416c0 35.3 28.7 64 64 64H384' +
    'c35.3 0 64-28.7 64-64V96c0-35.3-28.7-64-64-64H64z';
  const FA_CALENDAR_D =
    'M128 0c17.7 0 32 14.3 32 32V64H288V32c0-17.7 14.3-32 32-32s32 14.3 32 32V64h48' +
    'c26.5 0 48 21.5 48 48v48H0V112C0 85.5 21.5 64 48 64H96V32c0-17.7 14.3-32 32-32z' +
    'M0 192H448V464c0 26.5-21.5 48-48 48H48c-26.5 0-48-21.5-48-48V192z';
  const FA_USER_D =
    'M224 256A128 128 0 1 0 224 0a128 128 0 1 0 0 256z' +
    'm-45.7 48C79.8 304 0 383.8 0 482.3C0 498.7 13.3 512 29.7 512H418.3' +
    'c16.4 0 29.7-13.3 29.7-29.7C448 383.8 368.2 304 269.7 304H178.3z';
  const FA_LAYERS_D =
    'M264.5 5.2c14.9-6.9 32.1-6.9 47 0l218.6 101c8.5 3.9 13.9 12.4 13.9 21.8s-5.4 17.9-13.9 21.8' +
    'l-218.6 101c-14.9 6.9-32.1 6.9-47 0L45.9 149.8C37.4 145.8 32 137.3 32 128s5.4-17.9 13.9-21.8' +
    'L264.5 5.2zM476.9 209.6l53.2 24.6c8.5 3.9 13.9 12.4 13.9 21.8s-5.4 17.9-13.9 21.8' +
    'l-218.6 101c-14.9 6.9-32.1 6.9-47 0L45.9 277.8C37.4 273.8 32 265.3 32 256s5.4-17.9 13.9-21.8' +
    'l53.2-24.6 152 70.2c23.4 10.8 50.4 10.8 73.8 0l152-70.2z';
  const FA_FILTER_D =
    'M3.9 54.9C10.5 40.9 24.5 32 40 32H472c15.5 0 29.5 8.9 36.1 22.9s4.6 30.5-5.2 42.5' +
    'L320 320.9V448c0 12.1-6.8 23.2-17.7 28.6s-23.8 4.3-33.5-3l-64-48c-8.1-6-12.8-15.5-12.8-25.6' +
    'V320.9L9 97.3C-.7 85.4-2.8 68.8 3.9 54.9z';
  const FA_EYE_D =
    'M288 32c-80.8 0-145.5 36.8-192.6 80.6C48.6 156 17.3 208 2.5 243.7c-3.3 7.9-3.3 16.7 0 24.6' +
    'C17.3 304 48.6 356 95.4 399.4C142.5 443.2 207.2 480 288 480s145.5-36.8 192.6-80.6' +
    'c46.8-43.5 78.1-95.4 93-131.1c3.3-7.9 3.3-16.7 0-24.6c-14.9-35.7-46.2-87.7-93-131.1' +
    'C433.5 68.8 368.8 32 288 32zM144 256a144 144 0 1 1 288 0 144 144 0 1 1 -288 0z' +
    'm144-64c0 35.3-28.7 64-64 64c-7.1 0-13.9-1.2-20.3-3.3c-5.5-1.8-11.9 1.6-11.7 7.4' +
    'c.3 6.9 1.3 13.8 3.2 20.7c13.7 51.2 66.4 81.6 117.6 67.9s81.6-66.4 67.9-117.6' +
    'c-11.1-41.5-47.8-69.4-88.6-71.1c-5.8-.2-9.2 6.1-7.4 11.7c2.1 6.4 3.3 13.2 3.3 20.3z';
  const FA_EYE_SLASH_D =
    'M38.8 5.1C28.4-3.1 13.3-1.2 5.1 9.2S-1.2 34.7 9.2 42.9l592 464c10.4 8.2 25.5 6.3 33.7-4.1' +
    's6.3-25.5-4.1-33.7L525.6 386.7c39.6-40.6 66.4-86.1 79.9-118.4c3.3-7.9 3.3-16.7 0-24.6' +
    'c-14.9-35.7-46.2-87.7-93-131.1C465.5 68.8 400.8 32 320 32c-68.2 0-125 26.3-169.3 60.8L38.8 5.1z' +
    'M223.1 149.5C248.6 126.2 282.7 112 320 112c79.5 0 144 64.5 144 144c0 24.9-6.3 48.3-17.4 68.7' +
    'L408 294.5c8.4-19.3 10.6-41.4 4.8-63.3c-11.1-41.5-47.8-69.4-88.6-71.1c-5.8-.2-9.2 6.1-7.4 11.7' +
    'c2.1 6.4 3.3 13.2 3.3 20.3c0 10.2-2.4 19.8-6.6 28.3l-90.3-70.8z' +
    'M373 389.9c-16.4 6.5-34.3 10.1-53 10.1c-79.5 0-144-64.5-144-144c0-6.9 .5-13.6 1.4-20.2' +
    'L83.1 161.5C60.3 191.2 44 220.8 34.5 243.7c-3.3 7.9-3.3 16.7 0 24.6' +
    'c14.9 35.7 46.2 87.7 93 131.1C174.5 443.2 239.2 480 320 480c47.8 0 89.9-12.9 126.2-32.5L373 389.9z';
  const FA_PEN_D =
    'M362.7 19.3L314.3 67.7 444.3 197.7l48.4-48.4c25-25 25-65.5 0-90.5L453.3 19.3' +
    'c-25-25-65.5-25-90.5 0zm-71 71L58.6 323.5c-10.4 10.4-18 23.3-22.2 37.4L1 481.2' +
    'C-1.5 489.7 .8 498.8 7 505s15.3 8.5 23.7 6.1l120.3-35.4c14.1-4.2 27-11.8 37.4-22.2' +
    'L421.7 220.3 291.7 90.3z';

  function createSvgIcon(pathData, viewBox) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('fill', 'currentColor');
    path.setAttribute('d', pathData);
    svg.appendChild(path);
    return svg;
  }

  function syncPillMetricsFromSibling(pill) {
    let sib = pill?.previousElementSibling;
    while (sib && (sib.id === STAGE_PILL_ID || sib.id === LAST_ATTEMPT_PILL_ID)) {
      sib = sib.previousElementSibling;
    }
    if (!sib) return;
    const targetBtn = sib.matches?.('button, [role="button"]')
      ? sib
      : sib.querySelector?.('button, [role="button"]') || sib;
    try {
      const boxRect = targetBtn.getBoundingClientRect();
      const cs = window.getComputedStyle(targetBtn);
      const wrapCs = window.getComputedStyle(sib);
      const setVar = (name, val) => {
        if (val && val !== 'auto' && val !== 'normal') pill.style.setProperty(name, val);
      };
      if (boxRect.height >= 28 && boxRect.height <= 48) {
        pill.style.setProperty('--dc-chip-h', `${boxRect.height}px`);
      }
      setVar('--dc-chip-pl', cs.paddingLeft);
      setVar('--dc-chip-pr', cs.paddingRight);
      setVar('--dc-chip-mt', wrapCs.marginTop);
      setVar('--dc-chip-mb', wrapCs.marginBottom);
      setVar('--dc-chip-mr', wrapCs.marginRight !== '0px' ? wrapCs.marginRight : cs.marginRight);
      setVar('--dc-chip-radius', cs.borderRadius);
      let textEl = targetBtn;
      const walker = document.createTreeWalker(targetBtn, NodeFilter.SHOW_TEXT);
      let textNode;
      while ((textNode = walker.nextNode())) {
        if (textNode.nodeValue && textNode.nodeValue.trim().length > 0 && textNode.parentElement) {
          textEl = textNode.parentElement;
          break;
        }
      }
      const textCs = window.getComputedStyle(textEl);
      if (textCs.fontFamily) pill.style.setProperty('--dc-chip-ff', textCs.fontFamily);
      if (textCs.fontSize) pill.style.setProperty('--dc-chip-fs', textCs.fontSize);
      if (textCs.fontWeight) pill.style.setProperty('--dc-chip-fw', textCs.fontWeight);
      if (textCs.letterSpacing) pill.style.setProperty('--dc-chip-ls', textCs.letterSpacing);
      const ico = targetBtn.querySelector?.('svg, i, fa-icon');
      if (ico) {
        const icoH = Math.round(ico.getBoundingClientRect().height);
        if (icoH >= 12 && icoH <= 22) {
          pill.style.setProperty('--dc-chip-ico', `${icoH}px`);
        }
        const sibSvg = ico.tagName?.toLowerCase() === 'svg' ? ico : ico.querySelector?.('svg');
        const sibPath = sibSvg?.querySelector?.('path')?.getAttribute('d');
        const sibViewBox = sibSvg?.getAttribute('viewBox');
        const clearBtn = pill.querySelector('.dc-stage-pill-clear');
        if (clearBtn && sibPath && sibPath.length <= 2048 && sibViewBox) {
          clearBtn.replaceChildren(createSvgIcon(sibPath, sibViewBox));
        }
      }
    } catch {
      // keep CSS variable defaults
    }
  }

  function openStagePopover(pillEl) {
    if (document.getElementById(STAGE_POPOVER_ID)) {
      closeStagePopover();
      return;
    }
    closeModal();
    closeStagePopover();
    ensureButtonStyles();

    // Draft selection: set of INCLUDED stage keys (same UX as DriveCentric's Users multi-select).
    const draftIncluded = new Set(getIncludedStages(getActiveExcludedStages()).map((s) => s.key));

    const rect = pillEl.getBoundingClientRect();
    const topPx = Math.round(rect.bottom + 8);
    const pop = document.createElement('div');
    pop.id = STAGE_POPOVER_ID;
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Select lead stages');
    pop.style.top = `${topPx}px`;
    pop.style.left = `${Math.max(12, Math.min(Math.round(rect.left), window.innerWidth - 342))}px`;
    pop.style.setProperty('--dc-sp-top', `${topPx}px`);

    const content = document.createElement('div');
    content.className = 'dc-sp-content';

    const checkedIconProto = createSvgIcon(FA_SQUARE_CHECK_D, '0 32 448 448');
    const emptyIconProto = createSvgIcon(FA_SQUARE_EMPTY_D, '0 32 448 448');

    // Select-all row (matches drc-multi-select-select-all)
    const selectAllRow = document.createElement('button');
    selectAllRow.type = 'button';
    selectAllRow.className = 'dc-sp-row dc-sp-select-all';
    selectAllRow.setAttribute('role', 'checkbox');

    const selectAllLabel = document.createElement('span');
    selectAllLabel.className = 'dc-sp-name';
    selectAllLabel.textContent = `All ${LEAD_STAGES.length} Stages`;

    const selectAllBox = document.createElement('span');
    selectAllBox.className = 'dc-sp-checkbox';
    selectAllRow.append(selectAllLabel, selectAllBox);

    const listWrap = document.createElement('div');
    listWrap.className = 'dc-sp-list';

    const rowMap = new Map();

    const syncDraftUI = () => {
      const allChecked = draftIncluded.size === LEAD_STAGES.length;
      selectAllRow.setAttribute('aria-checked', allChecked ? 'true' : draftIncluded.size === 0 ? 'false' : 'mixed');
      selectAllBox.classList.toggle('checked', allChecked);
      selectAllBox.replaceChildren((allChecked ? checkedIconProto : emptyIconProto).cloneNode(true));

      for (const { key } of LEAD_STAGES) {
        const entry = rowMap.get(key);
        if (!entry) continue;
        const on = draftIncluded.has(key);
        entry.row.setAttribute('aria-checked', String(on));
        entry.box.classList.toggle('checked', on);
        entry.box.replaceChildren((on ? checkedIconProto : emptyIconProto).cloneNode(true));
      }
    };

    selectAllRow.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      e.preventDefault();
      e.stopPropagation();
      if (draftIncluded.size === LEAD_STAGES.length) {
        draftIncluded.clear();
      } else {
        for (const s of LEAD_STAGES) draftIncluded.add(s.key);
      }
      syncDraftUI();
    });

    for (const { key, label } of LEAD_STAGES) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'dc-sp-row';
      row.setAttribute('role', 'checkbox');

      const txt = document.createElement('span');
      txt.className = 'dc-sp-name';
      txt.textContent = label;

      const box = document.createElement('span');
      box.className = 'dc-sp-checkbox';

      row.append(txt, box);
      row.addEventListener('click', (e) => {
        if (!e.isTrusted) return;
        e.preventDefault();
        e.stopPropagation();
        if (draftIncluded.has(key)) {
          draftIncluded.delete(key);
        } else {
          draftIncluded.add(key);
        }
        syncDraftUI();
      });
      rowMap.set(key, { row, box });
      listWrap.appendChild(row);
    }
    syncDraftUI();

    content.append(selectAllRow, listWrap);

    // Native DriveCentric footer: Clear (basic) + Save (filled)
    const footer = document.createElement('div');
    footer.className = 'dc-sp-footer';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'dc-sp-btn dc-sp-btn--basic';
    clearBtn.textContent = 'Clear';
    clearBtn.addEventListener('click', async (e) => {
      if (!e.isTrusted) return;
      e.preventDefault();
      e.stopPropagation();
      closeStagePopover();
      await applyStageExclusionsToPage([], { refresh: true });
    });

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'dc-sp-btn dc-sp-btn--filled';
    saveBtn.textContent = 'Save';
    saveBtn.addEventListener('click', async (e) => {
      if (!e.isTrusted) return;
      e.preventDefault();
      e.stopPropagation();
      if (draftIncluded.size === 0) {
        showBanner('Select at least 1 stage (or click Clear to show all).', 'warn', { durationMs: 2800 });
        return;
      }
      const nextExcluded = LEAD_STAGES.filter((s) => !draftIncluded.has(s.key)).map((s) => s.key);
      closeStagePopover();
      await applyStageExclusionsToPage(nextExcluded, { refresh: true });
    });

    footer.append(clearBtn, saveBtn);
    pop.append(content, footer);

    const onDocMouseDown = (e) => {
      if (!pop.contains(e.target) && !pillEl.contains(e.target)) {
        closeStagePopover();
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeStagePopover();
      }
    };
    const cleanup = () => {
      document.removeEventListener('mousedown', onDocMouseDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
      const el = document.getElementById(STAGE_POPOVER_ID);
      if (el) el.remove();
    };
    activePopoverCleanup = cleanup;

    document.addEventListener('mousedown', onDocMouseDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    document.body.appendChild(pop);
  }

  let activeAttemptPopoverCleanup = null;

  function closeLastAttemptPopover() {
    if (activeAttemptPopoverCleanup) {
      const fn = activeAttemptPopoverCleanup;
      activeAttemptPopoverCleanup = null;
      fn();
    }
    const existing = document.getElementById(LAST_ATTEMPT_POPOVER_ID);
    if (existing) existing.remove();
  }

  async function applyLastAttemptFilterToPage(nextFilter, { refresh = true, silent = false } = {}) {
    if (!hasValidRuntime()) {
      if (!silent) showBanner('Extension was updated — refresh this DriveCentric tab to reconnect.', 'warn');
      return false;
    }
    const prevFilter = activeLastAttemptFilter ? { ...activeLastAttemptFilter } : null;
    const cleanNext = normalizeLastAttemptFilter(nextFilter);
    activeLastAttemptFilter = cleanNext;
    syncLastAttemptFilterPill();
    try {
      const res = await chrome.runtime.sendMessage({
        type: 'DC_SET_STAGE_EXCLUSIONS',
        viewType: 'leads',
        lastAttemptFilter: cleanNext,
        refresh
      });
      if (!res?.ok) {
        activeLastAttemptFilter = prevFilter;
        syncLastAttemptFilterPill();
        if (!silent) showBanner(res?.error || 'Could not update Last Attempt filter.', 'warn');
        return false;
      }
      const saved = await saveLastAttemptFilter();
      if (!saved && !silent) {
        showBanner('Applied Last Attempt filter, but could not save to browser storage.', 'warn');
      } else if (!silent) {
        showBanner(
          cleanNext
            ? `Filtered Last Attempt: ${formatLastAttemptLabel(cleanNext)}.`
            : 'Cleared Last Attempt filter.',
          'success',
          { durationMs: 3200 }
        );
      }
      startBoundedMountWatch();
      return true;
    } catch {
      activeLastAttemptFilter = prevFilter;
      syncLastAttemptFilterPill();
      if (!silent) showBanner('Could not reach DriveCentric tab — refresh to reconnect.', 'warn');
      return false;
    }
  }

  function openLastAttemptPopover(anchorEl) {
    if (document.getElementById(LAST_ATTEMPT_POPOVER_ID)) {
      closeLastAttemptPopover();
      return;
    }
    closeModal();
    closeStagePopover();
    closePresetsPopover();
    closeLastAttemptPopover();
    ensureButtonStyles();

    const rect = anchorEl.getBoundingClientRect();
    const popWidth = 300;
    const topPx = Math.round(rect.bottom + 8);
    const leftPx = Math.max(12, Math.min(Math.round(rect.left), window.innerWidth - popWidth - 12));

    const pop = document.createElement('div');
    pop.id = LAST_ATTEMPT_POPOVER_ID;
    pop.className = 'dc-attempt-popover';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Filter by Last Attempt');
    pop.style.top = `${topPx}px`;
    pop.style.left = `${leftPx}px`;

    const init = activeLastAttemptFilter || { mode: 'older', amount: 3, unit: 'days', includeNever: true };
    let draftMode = init.mode || 'older';
    let draftAmount = init.amount || 3;
    let draftUnit = init.unit || 'days';
    let draftIncludeNever = init.includeNever !== false;

    const header = document.createElement('div');
    header.className = 'dc-stage-pop-header';
    const title = document.createElement('span');
    title.textContent = 'Last Attempt';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'dc-stage-pop-x';
    closeBtn.textContent = '✕';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.addEventListener('click', () => closeLastAttemptPopover());
    header.append(title, closeBtn);

    const body = document.createElement('div');
    body.className = 'dc-attempt-pop-body';

    const modeRow = document.createElement('div');
    modeRow.className = 'dc-attempt-modes';
    const modeBtns = new Map();
    for (const [val, lbl] of [
      ['older', 'Older than'],
      ['within', 'Within last'],
      ['never', 'Never']
    ]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dc-attempt-mode-btn';
      b.textContent = lbl;
      b.addEventListener('click', (e) => {
        if (!e.isTrusted) return;
        draftMode = val;
        syncDraftUi();
      });
      modeBtns.set(val, b);
      modeRow.appendChild(b);
    }

    const presetsRow = document.createElement('div');
    presetsRow.className = 'dc-attempt-chips';
    const quickChips = [
      { amount: 1, unit: 'today', label: 'Today' },
      { amount: 24, unit: 'hours', label: '24h' },
      { amount: 3, unit: 'days', label: '3d' },
      { amount: 7, unit: 'days', label: '7d' },
      { amount: 14, unit: 'days', label: '14d' },
      { amount: 30, unit: 'days', label: '30d' }
    ];
    const chipEls = [];
    for (const q of quickChips) {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'dc-attempt-chip';
      c.textContent = q.label;
      c.addEventListener('click', (e) => {
        if (!e.isTrusted) return;
        draftAmount = q.amount;
        draftUnit = q.unit;
        if (q.unit !== 'today') {
          amountInput.value = String(draftAmount);
          unitSelect.value = draftUnit;
        }
        syncDraftUi();
      });
      chipEls.push({ el: c, ...q });
      presetsRow.appendChild(c);
    }

    const customRow = document.createElement('div');
    customRow.className = 'dc-attempt-custom';
    const amountInput = document.createElement('input');
    amountInput.type = 'number';
    amountInput.min = '1';
    amountInput.max = '3650';
    amountInput.value = String(draftUnit === 'today' ? 3 : draftAmount);
    amountInput.setAttribute('aria-label', 'Time amount');
    amountInput.addEventListener('input', () => {
      if (draftUnit === 'today') {
        draftUnit = unitSelect.value === 'hours' ? 'hours' : 'days';
      }
      const parsed = Math.round(Number(amountInput.value));
      if (Number.isFinite(parsed) && parsed >= 1) draftAmount = parsed;
      syncDraftUi();
    });
    const unitSelect = document.createElement('select');
    unitSelect.setAttribute('aria-label', 'Time unit');
    for (const [val, lbl] of [
      ['days', 'days'],
      ['hours', 'hours']
    ]) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = lbl;
      unitSelect.appendChild(opt);
    }
    unitSelect.value = draftUnit === 'hours' ? 'hours' : 'days';
    unitSelect.addEventListener('change', () => {
      draftUnit = unitSelect.value === 'hours' ? 'hours' : 'days';
      const parsed = Math.round(Number(amountInput.value));
      if (Number.isFinite(parsed) && parsed >= 1) draftAmount = parsed;
      syncDraftUi();
    });
    customRow.append(amountInput, unitSelect);

    const todayHint = document.createElement('div');
    todayHint.className = 'dc-attempt-hint';

    const includeNeverLabel = document.createElement('label');
    includeNeverLabel.className = 'dc-attempt-check';
    const includeNeverCb = document.createElement('input');
    includeNeverCb.type = 'checkbox';
    includeNeverCb.checked = draftIncludeNever;
    includeNeverCb.addEventListener('change', () => {
      draftIncludeNever = includeNeverCb.checked;
    });
    const includeNeverTxt = document.createElement('span');
    includeNeverTxt.textContent = 'Include never attempted';
    includeNeverLabel.append(includeNeverCb, includeNeverTxt);

    const neverHint = document.createElement('div');
    neverHint.className = 'dc-attempt-hint';
    neverHint.textContent = 'Shows only leads with no recorded attempt yet.';

    const syncChipHighlight = () => {
      for (const c of chipEls) {
        c.el.classList.toggle('is-active', c.amount === draftAmount && c.unit === draftUnit);
      }
    };

    const syncDraftUi = () => {
      for (const [val, b] of modeBtns.entries()) {
        b.classList.toggle('is-active', val === draftMode);
      }
      const isNever = draftMode === 'never';
      const isToday = !isNever && draftUnit === 'today';
      presetsRow.hidden = isNever;
      customRow.hidden = isNever;
      todayHint.hidden = !isToday;
      todayHint.textContent =
        draftMode === 'older'
          ? 'Hides leads attempted since 12:00 AM today.'
          : 'Shows leads attempted since 12:00 AM today.';
      includeNeverLabel.hidden = draftMode !== 'older';
      neverHint.hidden = !isNever;
      syncChipHighlight();
    };

    syncDraftUi();
    body.append(modeRow, presetsRow, todayHint, customRow, includeNeverLabel, neverHint);

    const footer = document.createElement('div');
    footer.className = 'dc-stage-pop-footer';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'dc-stage-pop-sec';
    clearBtn.textContent = 'Clear';
    clearBtn.addEventListener('click', async (e) => {
      if (!e.isTrusted) return;
      closeLastAttemptPopover();
      await applyLastAttemptFilterToPage(null, { refresh: true });
    });

    const applyBtn = document.createElement('button');
    applyBtn.type = 'button';
    applyBtn.className = 'dc-stage-pop-pri';
    applyBtn.textContent = 'Apply';
    applyBtn.addEventListener('click', async (e) => {
      if (!e.isTrusted) return;
      const next =
        draftMode === 'never'
          ? { mode: 'never' }
          : draftUnit === 'today'
            ? normalizeLastAttemptFilter({
                mode: draftMode,
                amount: 1,
                unit: 'today',
                includeNever: draftIncludeNever
              })
            : normalizeLastAttemptFilter({
                mode: draftMode,
                amount: Number(amountInput.value),
                unit: unitSelect.value,
                includeNever: draftIncludeNever
              });
      if (!next) {
        amountInput.focus();
        return;
      }
      closeLastAttemptPopover();
      await applyLastAttemptFilterToPage(next, { refresh: true });
    });

    footer.append(clearBtn, applyBtn);
    pop.append(header, body, footer);

    const onOutside = (e) => {
      if (!pop.contains(e.target) && !anchorEl.contains(e.target)) {
        closeLastAttemptPopover();
      }
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeLastAttemptPopover();
      }
    };
    const timer = window.setTimeout(() => {
      document.addEventListener('mousedown', onOutside, true);
    }, 0);
    document.addEventListener('keydown', onEsc, true);
    activeAttemptPopoverCleanup = () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', onOutside, true);
      document.removeEventListener('keydown', onEsc, true);
    };

    document.body.appendChild(pop);
  }

  function syncLastAttemptFilterPill() {
    const existing = document.getElementById(LAST_ATTEMPT_PILL_ID);
    const isLeads = getCurrentViewType() === 'leads';
    const clean = normalizeLastAttemptFilter(activeLastAttemptFilter);

    if (!featureFlags.enableStageFilter || !isLeads || !clean) {
      if (existing) existing.remove();
      closeLastAttemptPopover();
      return;
    }

    const labelText = `Last Attempt: ${formatLastAttemptLabel(clean)}`;
    if (existing && existing.isConnected && existing.dataset.dcBridgeInstance === BRIDGE_INSTANCE_ID) {
      const lbl = existing.querySelector('.dc-stage-pill-label');
      if (lbl) lbl.textContent = labelText;
      return;
    }
    if (existing) existing.remove();

    const addFilterAnchor = findAddFilterAnchor();
    if (!addFilterAnchor || !addFilterAnchor.parentElement) return;

    ensureButtonStyles();

    const pill = document.createElement('div');
    pill.id = LAST_ATTEMPT_PILL_ID;
    pill.className = 'dc-custom-filter-pill';
    pill.dataset.dcBridgeVersion = BRIDGE_VERSION;
    pill.dataset.dcBridgeInstance = BRIDGE_INSTANCE_ID;

    const mainBtn = document.createElement('button');
    mainBtn.type = 'button';
    mainBtn.className = 'dc-stage-pill-main';

    const lbl = document.createElement('span');
    lbl.className = 'dc-stage-pill-label';
    lbl.textContent = labelText;
    mainBtn.appendChild(lbl);

    mainBtn.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      e.preventDefault();
      e.stopPropagation();
      openLastAttemptPopover(pill);
    });

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'dc-stage-pill-clear';
    clearBtn.setAttribute('aria-label', 'Clear Last Attempt filter');
    clearBtn.appendChild(createSvgIcon(FA_CIRCLE_XMARK_D, '0 0 512 512'));
    clearBtn.addEventListener('click', async (e) => {
      if (!e.isTrusted) return;
      e.preventDefault();
      e.stopPropagation();
      closeLastAttemptPopover();
      await applyLastAttemptFilterToPage(null, { refresh: true });
    });

    pill.append(mainBtn, clearBtn);
    addFilterAnchor.parentElement.insertBefore(pill, addFilterAnchor);
    syncPillMetricsFromSibling(pill);
  }

  function syncStageFilterPill() {
    const existing = document.getElementById(STAGE_PILL_ID);
    const isLeads = getCurrentViewType() === 'leads';
    const exclCount = countActiveStageExclusions();

    if (!featureFlags.enableStageFilter || !isLeads || exclCount === 0) {
      if (existing) existing.remove();
      closeStagePopover();
      return;
    }

    const labelText = formatStagePillLabel();
    if (existing && existing.isConnected && existing.dataset.dcBridgeInstance === BRIDGE_INSTANCE_ID) {
      const lbl = existing.querySelector('.dc-stage-pill-label');
      if (lbl) lbl.textContent = labelText;
      return;
    }
    if (existing) existing.remove();

    const addFilterAnchor = findAddFilterAnchor();
    if (!addFilterAnchor || !addFilterAnchor.parentElement) return;

    ensureButtonStyles();

    const pill = document.createElement('div');
    pill.id = STAGE_PILL_ID;
    pill.dataset.dcBridgeVersion = BRIDGE_VERSION;
    pill.dataset.dcBridgeInstance = BRIDGE_INSTANCE_ID;

    const mainBtn = document.createElement('button');
    mainBtn.type = 'button';
    mainBtn.className = 'dc-stage-pill-main';

    const lbl = document.createElement('span');
    lbl.className = 'dc-stage-pill-label';
    lbl.textContent = labelText;
    mainBtn.appendChild(lbl);

    mainBtn.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      e.preventDefault();
      e.stopPropagation();
      openStagePopover(pill);
    });

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'dc-stage-pill-clear';
    clearBtn.setAttribute('aria-label', 'Clear stage filter');
    clearBtn.appendChild(createSvgIcon(FA_CIRCLE_XMARK_D, '0 0 512 512'));
    clearBtn.addEventListener('click', async (e) => {
      if (!e.isTrusted) return;
      e.preventDefault();
      e.stopPropagation();
      closeStagePopover();
      await applyStageExclusionsToPage([], { refresh: true });
    });

    pill.append(mainBtn, clearBtn);
    addFilterAnchor.parentElement.insertBefore(pill, addFilterAnchor);
    syncPillMetricsFromSibling(pill);
  }

  function injectStageIntoAddFilterMenu() {
    if (!featureFlags.enableStageFilter || getCurrentViewType() !== 'leads') return false;
    const lists = document.querySelectorAll('drc-single-selection-list .single-selection-list');
    for (const list of lists) {
      if (!list.getClientRects().length) continue;
      const text = list.textContent || '';
      if (!(/\bStore\b/.test(text) && /\bUsers\b/.test(text) && /\bDate\b/.test(text))) continue;
      if (list.querySelector(`#${ADD_FILTER_STAGE_ITEM_ID}`)) return true;

      ensureButtonStyles();

      const item = document.createElement('button');
      item.id = ADD_FILTER_STAGE_ITEM_ID;
      item.type = 'button';
      item.className = 'dc-add-filter-stage-item';

      const name = document.createElement('span');
      name.textContent = 'Stage';
      item.appendChild(name);

      item.addEventListener('click', (e) => {
        if (!e.isTrusted) return;
        e.preventDefault();
        e.stopPropagation();

        const anchorEl = document.getElementById(STAGE_PILL_ID) || findAddFilterAnchor();
        // Close DriveCentric's native "+ Add Filter" dropdown cleanly before opening Stage picker.
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
        const addBtn = findAddFilterAnchor();
        if (addBtn && list.isConnected) {
          try {
            addBtn.click();
          } catch {
            // ignore
          }
        }
        window.setTimeout(() => {
          const targetAnchor = document.getElementById(STAGE_PILL_ID) || anchorEl || findAddFilterAnchor();
          if (targetAnchor) openStagePopover(targetAnchor);
        }, 40);
      });

      // Match exact typography & height of native sibling items in this dropdown.
      const siblingItem = list.querySelector('drc-list-item, [class*="list-item"], li, button');
      if (siblingItem) {
        const sStyle = window.getComputedStyle(siblingItem);
        if (sStyle.fontSize) item.style.setProperty('font-size', sStyle.fontSize, 'important');
        if (sStyle.fontWeight) item.style.setProperty('font-weight', sStyle.fontWeight, 'important');
        const sHeight = Math.round(siblingItem.getBoundingClientRect().height);
        if (sHeight >= 32 && sHeight <= 56) item.style.height = `${sHeight}px`;
      }

      // Place cleanly below cdk-virtual-scroll-viewport so Angular virtual scroll never touches it.
      list.appendChild(item);

      if (!list.querySelector(`#${ADD_FILTER_ATTEMPT_ITEM_ID}`)) {
        const attemptItem = document.createElement('button');
        attemptItem.id = ADD_FILTER_ATTEMPT_ITEM_ID;
        attemptItem.type = 'button';
        attemptItem.className = 'dc-add-filter-stage-item';

        const attemptName = document.createElement('span');
        attemptName.textContent = 'Last Attempt';
        attemptItem.appendChild(attemptName);

        if (siblingItem) {
          const sStyle = window.getComputedStyle(siblingItem);
          if (sStyle.fontSize) attemptItem.style.setProperty('font-size', sStyle.fontSize, 'important');
          if (sStyle.fontWeight) attemptItem.style.setProperty('font-weight', sStyle.fontWeight, 'important');
          const sHeight = Math.round(siblingItem.getBoundingClientRect().height);
          if (sHeight >= 32 && sHeight <= 56) attemptItem.style.height = `${sHeight}px`;
        }

        attemptItem.addEventListener('click', (e) => {
          if (!e.isTrusted) return;
          e.preventDefault();
          e.stopPropagation();

          const anchorEl = document.getElementById(LAST_ATTEMPT_PILL_ID) || findAddFilterAnchor();
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
          const addBtn = findAddFilterAnchor();
          if (addBtn && list.isConnected) {
            try {
              addBtn.click();
            } catch {
              // ignore
            }
          }
          window.setTimeout(() => {
            const targetAnchor =
              document.getElementById(LAST_ATTEMPT_PILL_ID) || anchorEl || findAddFilterAnchor();
            if (targetAnchor) openLastAttemptPopover(targetAnchor);
          }, 40);
        });

        list.appendChild(attemptItem);
      }
      return true;
    }
    return false;
  }

  document.addEventListener(
    'click',
    (e) => {
      if (!e.isTrusted || !hasValidRuntime()) return;
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      const btn = target.closest('button, [role="button"]');
      if (!btn || btn.children.length > 3) return;
      const label = (btn.textContent || '').replace(/\s+/g, ' ').trim();
      if (/^clear\s+all$/i.test(label) && (countActiveStageExclusions() > 0 || activeLastAttemptFilter)) {
        if (getCurrentViewType() !== 'leads') return;
        const addFilter = findAddFilterAnchor();
        if (addFilter) {
          const btnTop = btn.getBoundingClientRect().top;
          const addTop = addFilter.getBoundingClientRect().top;
          if (Math.abs(btnTop - addTop) > 80) return;
        }
        closeStagePopover();
        closeLastAttemptPopover();
        applyStageExclusionsToPage([], { refresh: true, silent: true, clearLastAttempt: true });
        return;
      }
      if (!/^\+?\s*add\s+filter$/i.test(label)) return;
      if (getCurrentViewType() !== 'leads') return;

      // Angular renders the dropdown overlay on the next tick; check briefly without any permanent observer.
      window.requestAnimationFrame(() => {
        if (!injectStageIntoAddFilterMenu()) {
          window.setTimeout(() => {
            if (!injectStageIntoAddFilterMenu()) {
              window.setTimeout(injectStageIntoAddFilterMenu, 140);
            }
          }, 50);
        }
      });
    },
    true
  );

  function summarizePresetTags(preset) {
    const tags = [];
    const rolling = preset?.rollingDate;
    if (rolling && rolling !== 'keep') {
      const match = ROLLING_DATE_OPTIONS.find((o) => o.value === rolling);
      if (match) tags.push({ text: match.label, kind: 'active' });
    } else if (preset?.filters?.date?.displayName) {
      tags.push({ text: preset.filters.date.displayName, kind: 'default' });
    } else if (preset?.filters?.date?.dateFrom) {
      tags.push({ text: 'Saved date', kind: 'default' });
    }

    const f = preset?.filters && typeof preset.filters === 'object' ? preset.filters : {};
    const countMap = [
      ['stores', 'store', 'stores'],
      ['users', 'user', 'users'],
      ['teams', 'team', 'teams'],
      ['sources', 'source', 'sources'],
      ['tags', 'tag', 'tags'],
      ['customerTags', 'cust tag', 'cust tags'],
      ['makes', 'make', 'makes'],
      ['models', 'model', 'models'],
      ['years', 'year', 'years'],
      ['vehicleStatuses', 'status', 'statuses'],
      ['mileages', 'mileage', 'mileages']
    ];
    for (const [key, singular, plural] of countMap) {
      if (Array.isArray(f[key]) && f[key].length > 0) {
        tags.push({ text: `${f[key].length} ${f[key].length === 1 ? singular : plural}`, kind: 'default' });
      }
    }

    const excl = normalizeExcludedStages(preset?.excludedStages ?? preset?.stageExclusions);
    if (excl.length > 0) {
      tags.push({ text: formatStagePillLabel(excl), kind: 'pii' });
    }

    if (tags.length === 0) tags.push({ text: 'All leads', kind: 'default' });
    return tags;
  }

  async function applyStageExclusionsToPage(
    nextExcluded,
    { refresh = true, silent = false, clearLastAttempt = false, lastAttemptFilter } = {}
  ) {
    if (!hasValidRuntime()) {
      if (!silent) showBanner('Extension was updated — refresh this DriveCentric tab to reconnect.', 'warn');
      return false;
    }
    const scope = getPresetsScope();
    const prevExcluded = [...getActiveExcludedStages(scope)];
    const prevLastAttempt = activeLastAttemptFilter ? { ...activeLastAttemptFilter } : null;
    const cleanNext = normalizeExcludedStages(nextExcluded);
    setActiveExcludedStages(cleanNext, scope);
    if (clearLastAttempt) {
      activeLastAttemptFilter = null;
    } else if (lastAttemptFilter !== undefined) {
      activeLastAttemptFilter = normalizeLastAttemptFilter(lastAttemptFilter);
    }
    updatePresetsButtonLabel();
    syncStageFilterPill();
    syncLastAttemptFilterPill();
    try {
      const payload = {
        type: 'DC_SET_STAGE_EXCLUSIONS',
        viewType: scope,
        excludedStages: cleanNext,
        refresh
      };
      if (clearLastAttempt) {
        payload.lastAttemptFilter = null;
      } else if (lastAttemptFilter !== undefined) {
        payload.lastAttemptFilter = normalizeLastAttemptFilter(lastAttemptFilter);
      }
      const res = await chrome.runtime.sendMessage(payload);
      if (!res?.ok) {
        setActiveExcludedStages(prevExcluded, scope);
        if (clearLastAttempt || lastAttemptFilter !== undefined) {
          activeLastAttemptFilter = prevLastAttempt;
        }
        updatePresetsButtonLabel();
        syncStageFilterPill();
        syncLastAttemptFilterPill();
        if (!silent) showBanner(res?.error || 'Could not update stage filters.', 'warn');
        return false;
      }
      const saved = await saveStageExclusions(scope);
      if (clearLastAttempt || lastAttemptFilter !== undefined) {
        await saveLastAttemptFilter();
      }
      if (!saved && !silent) {
        showBanner('Applied stage filter, but could not save to browser storage.', 'warn');
      } else if (!silent) {
        const includedCount = LEAD_STAGES.length - cleanNext.length;
        showBanner(
          cleanNext.length > 0
            ? `Showing ${includedCount} of ${LEAD_STAGES.length} stages.`
            : 'Showing all stages.',
          'success',
          { durationMs: 3200 }
        );
      }
      startBoundedMountWatch();
      return true;
    } catch {
      setActiveExcludedStages(prevExcluded, scope);
      if (clearLastAttempt || lastAttemptFilter !== undefined) {
        activeLastAttemptFilter = prevLastAttempt;
      }
      updatePresetsButtonLabel();
      syncStageFilterPill();
      syncLastAttemptFilterPill();
      if (!silent) showBanner('Could not reach DriveCentric tab — refresh to reconnect.', 'warn');
      return false;
    }
  }

  async function applySavedPreset(preset) {
    if (!hasValidRuntime()) {
      showBanner('Extension was updated — refresh this DriveCentric tab to reconnect.', 'warn');
      return false;
    }
    try {
      const scope = getPresetsScope();
      const isLeadsView = scope === 'leads';
      const presetExcluded = featureFlags.enableStageFilter
        ? normalizeExcludedStages(preset.excludedStages ?? preset.stageExclusions)
        : undefined;
      const presetLastAttempt =
        isLeadsView && featureFlags.enableStageFilter
          ? normalizeLastAttemptFilter(preset.lastAttemptFilter)
          : undefined;
      const rawFilters = preset.filters && typeof preset.filters === 'object' ? preset.filters : {};
      const activeList = Array.isArray(preset.activeFilters) ? preset.activeFilters : null;
      const filteredFilters = {};
      for (const [k, v] of Object.entries(rawFilters)) {
        if (isKeyActiveInPreset(k, activeList)) {
          filteredFilters[k] = v;
        }
      }
      const res = await chrome.runtime.sendMessage({
        type: 'DC_APPLY_PIPELINE_FILTERS',
        viewType: scope,
        filters: isLeadsView ? filteredFilters : rawFilters,
        rollingDate: preset.rollingDate || 'keep',
        ...(featureFlags.enableStageFilter ? { excludedStages: presetExcluded } : {}),
        ...(isLeadsView && featureFlags.enableStageFilter ? { lastAttemptFilter: presetLastAttempt } : {})
      });
      if (!res?.ok) {
        showBanner(res?.error || 'Could not apply preset.', 'warn');
        return false;
      }
      if (featureFlags.enableStageFilter) {
        setActiveExcludedStages(presetExcluded, scope);
        await saveStageExclusions(scope);
        syncStageFilterPill();
        if (isLeadsView) {
          activeLastAttemptFilter = presetLastAttempt || null;
          await saveLastAttemptFilter();
          syncLastAttemptFilterPill();
        }
      }
      updatePresetsButtonLabel();
      startBoundedMountWatch();
      showBanner(`Applied preset "${preset.name}".`, 'success', { durationMs: 3200 });
      return true;
    } catch {
      showBanner('Could not reach DriveCentric tab — refresh to reconnect.', 'warn');
      return false;
    }
  }

  let activePresetsPopoverCleanup = null;

  function closePresetsPopover() {
    if (activePresetsPopoverCleanup) {
      const fn = activePresetsPopoverCleanup;
      activePresetsPopoverCleanup = null;
      fn();
    }
    const existing = document.getElementById(PRESETS_POPOVER_ID);
    if (existing) existing.remove();
  }

  function extractFilterItemLabel(item, { firstNameOnly = false, allowNumeric = false } = {}) {
    if (item === null || item === undefined) return '';
    let raw = '';
    if (typeof item === 'number') {
      raw = allowNumeric ? String(item) : '';
    } else if (typeof item === 'string') {
      const trimmed = item.trim();
      if (!trimmed || /^[0-9a-f-]{32,}$/i.test(trimmed) || (!allowNumeric && /^\d+$/.test(trimmed))) {
        raw = '';
      } else {
        raw = trimmed;
      }
    } else if (typeof item === 'object') {
      const candidate =
        item.displayName ||
        item.fullName ||
        item.firstName ||
        item.name ||
        item.description ||
        item.label ||
        item.title ||
        item.text ||
        (typeof item.value === 'string' ? item.value : '');
      raw = String(candidate || '').trim();
      if (/^[0-9a-f-]{32,}$/i.test(raw) || (!allowNumeric && /^\d+$/.test(raw))) {
        raw = '';
      }
    }
    raw = raw.replace(/\s+/g, ' ').trim();
    if (!raw) return '';
    if (firstNameOnly && raw.includes(' ')) raw = raw.split(' ')[0];
    return raw.length > 20 ? `${raw.slice(0, 19)}…` : raw;
  }

  function formatCompactDateRange(dateObj) {
    if (!dateObj || (!dateObj.dateFrom && !dateObj.dateTo)) return '';
    const rawDisplay = typeof dateObj.displayName === 'string' ? dateObj.displayName.trim() : '';
    const isCustom =
      String(dateObj.identifier || '').trim().toLowerCase() === 'custom' ||
      rawDisplay.toLowerCase() === 'custom' ||
      !rawDisplay;
    if (!isCustom) return rawDisplay;
    const fmt = (iso) => {
      if (!iso) return '';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    };
    const fromStr = fmt(dateObj.dateFrom);
    const toStr = fmt(dateObj.dateTo);
    if (fromStr && toStr && fromStr !== toStr) return `${fromStr} – ${toStr}`;
    return fromStr || toStr || 'Custom date';
  }

  function formatPresetStageSummary(excluded) {
    const clean = normalizeExcludedStages(excluded);
    if (clean.length === 0) return '';
    const included = getIncludedStages(clean);
    if (included.length === 1) return included[0].label;
    if (included.length === 2) return `${included[0].label}, ${included[1].label}`;
    return `${included.length} stages`;
  }

  function isKeyActiveInPreset(key, activeFiltersList) {
    if (!Array.isArray(activeFiltersList)) return true;
    if (activeFiltersList.length === 0) return false;
    const normalized = new Set(
      activeFiltersList.map((entry) => String(entry || '').trim().toLowerCase().replace(/[^a-z]/g, ''))
    );
    const aliasMap = {
      stores: ['stores', 'store'],
      users: ['users', 'user'],
      teams: ['teams', 'team'],
      date: ['date'],
      sources: ['sources', 'source'],
      makes: ['makes', 'make'],
      models: ['models', 'model'],
      years: ['years', 'year'],
      vehicleStatuses: ['vehiclestatuses', 'vehiclestatus', 'newused'],
      tags: ['tags', 'tag'],
      customerTags: ['customertags', 'customertag'],
      mileages: ['mileages', 'mileage'],
      appointmentType: ['appointmenttype'],
      appointmentStatus: ['appointmentstatus'],
      appointmentConfirmationStatus: ['appointmentconfirmationstatus']
    };
    const aliases = aliasMap[key] || [key.toLowerCase()];
    return aliases.some((a) => normalized.has(a));
  }

  function buildPresetDetailRows(preset) {
    const rows = [];
    const f = preset?.filters && typeof preset.filters === 'object' ? preset.filters : {};
    const activeList = Array.isArray(preset?.activeFilters) ? preset.activeFilters : null;

    // Date (Leads or Appointments)
    const rolling = preset?.rollingDate;
    if (rolling && rolling !== 'keep' && rolling !== 'clear') {
      const rollingLabel = formatRollingDateLabel(rolling);
      if (rollingLabel) {
        rows.push({
          key: 'date',
          category: 'Date',
          icon: 'calendar',
          text: rollingLabel
        });
      }
    } else if (rolling !== 'clear' && f.appointmentDate && typeof f.appointmentDate === 'object') {
      const apptDateText =
        f.appointmentDate.type && f.appointmentDate.type !== 'Custom'
          ? f.appointmentDate.type
          : formatCompactDateRange({
              dateFrom: f.appointmentDate.startDate,
              dateTo: f.appointmentDate.endDate,
              identifier: 'custom'
            }) || f.appointmentDate.formatted;
      if (apptDateText) {
        rows.push({ key: 'appointmentDate', category: 'Date', icon: 'calendar', text: apptDateText });
      }
    } else if (rolling !== 'clear' && isKeyActiveInPreset('date', activeList)) {
      const dateStr = formatCompactDateRange(f.date);
      if (dateStr) {
        rows.push({ key: 'date', category: 'Date', icon: 'calendar', text: dateStr });
      }
    }

    // Appointments category filters (appointmentFiltersService.selectedFilters.items)
    if (Array.isArray(f.appointmentItems) && f.appointmentItems.length > 0) {
      for (const cat of f.appointmentItems) {
        const keyValue = typeof cat?.keyValue === 'string' ? cat.keyValue.trim() : '';
        const opts = Array.isArray(cat?.options) ? cat.options : [];
        if (!keyValue || opts.length === 0) continue;
        const isUser = /user/i.test(keyValue);
        const first = extractFilterItemLabel(opts[0], { firstNameOnly: isUser, allowNumeric: true });
        const second = opts.length === 2 ? extractFilterItemLabel(opts[1], { firstNameOnly: isUser, allowNumeric: true }) : '';
        let label;
        if (first && opts.length === 1) {
          label = first;
        } else if (first && second && opts.length === 2) {
          label = `${first}, ${second}`;
        } else if (first && opts.length === 2) {
          label = `${first} +1`;
        } else {
          label = `${opts.length} selected`;
        }
        rows.push({
          key: `appt:${keyValue}`,
          category: keyValue,
          icon: isUser ? 'user' : 'filter',
          text: label
        });
      }
    }

    // Users
    if (isKeyActiveInPreset('users', activeList) && Array.isArray(f.users) && f.users.length > 0) {
      const first = extractFilterItemLabel(f.users[0], { firstNameOnly: true });
      const second = f.users.length === 2 ? extractFilterItemLabel(f.users[1], { firstNameOnly: true }) : '';
      let label;
      if (f.users.length === 1 && first) {
        label = first;
      } else if (f.users.length === 2 && first && second) {
        label = `${first}, ${second}`;
      } else if (f.users.length === 2 && first) {
        label = `${first} +1`;
      } else {
        label = `${f.users.length} ${f.users.length === 1 ? 'user' : 'users'}`;
      }
      rows.push({ key: 'users', category: 'Users', icon: 'user', text: label });
    }

    // Stages
    const excl = normalizeExcludedStages(preset?.excludedStages ?? preset?.stageExclusions);
    if (excl.length > 0) {
      rows.push({ key: 'stages', category: 'Stages', icon: 'layers', text: formatPresetStageSummary(excl) });
    }

    // Last Attempt
    const lastAttempt = normalizeLastAttemptFilter(preset?.lastAttemptFilter);
    if (lastAttempt) {
      rows.push({
        key: 'lastAttempt',
        category: 'Last Attempt',
        icon: 'calendar',
        text: formatLastAttemptLabel(lastAttempt)
      });
    }

    // Other array filters
    const filterMeta = [
      ['sources', 'Source', 'source', 'sources', false],
      ['stores', 'Store', 'store', 'stores', false],
      ['teams', 'Team', 'team', 'teams', false],
      ['tags', 'Tags', 'tag', 'tags', false],
      ['customerTags', 'Customer Tags', 'cust tag', 'cust tags', false],
      ['vehicleStatuses', 'New/Used', 'status', 'statuses', false],
      ['years', 'Year', 'year', 'years', true],
      ['makes', 'Make', 'make', 'makes', false],
      ['models', 'Model', 'model', 'models', false],
      ['mileages', 'Mileage', 'mileage', 'mileages', true],
      ['appointmentType', 'Appt Type', 'appt type', 'appt types', false],
      ['appointmentStatus', 'Appt Status', 'appt status', 'appt statuses', false]
    ];
    for (const [key, category, singular, plural, allowNumeric] of filterMeta) {
      if (!isKeyActiveInPreset(key, activeList)) continue;
      if (!Array.isArray(f[key]) || f[key].length === 0) continue;
      const first = extractFilterItemLabel(f[key][0], { allowNumeric });
      const second = f[key].length === 2 ? extractFilterItemLabel(f[key][1], { allowNumeric }) : '';
      let label;
      if (first && f[key].length === 1) {
        label = first;
      } else if (first && second && f[key].length === 2) {
        label = `${first}, ${second}`;
      } else if (first && f[key].length === 2) {
        label = `${first} +1`;
      } else {
        label = `${f[key].length} ${f[key].length === 1 ? singular : plural}`;
      }
      rows.push({ key, category, icon: 'filter', text: label });
    }

    if (
      isKeyActiveInPreset('appointmentConfirmationStatus', activeList) &&
      f.appointmentConfirmationStatus !== undefined &&
      f.appointmentConfirmationStatus !== null
    ) {
      const rawConf =
        typeof f.appointmentConfirmationStatus === 'object'
          ? f.appointmentConfirmationStatus.confirmed
          : f.appointmentConfirmationStatus;
      const confLabel =
        rawConf === true
          ? 'Confirmed'
          : rawConf === false
            ? 'Unconfirmed'
            : extractFilterItemLabel(f.appointmentConfirmationStatus) || 'Confirmation';
      rows.push({ key: 'appointmentConfirmationStatus', category: 'Confirmation', icon: 'filter', text: confLabel });
    }

    return rows;
  }

  function buildPresetSubtextTokens(preset) {
    const rows = buildPresetDetailRows(preset);
    if (rows.length === 0) {
      return [{ icon: null, text: 'All leads' }];
    }
    if (rows.length > 4) {
      return [...rows.slice(0, 3), { icon: null, text: `+${rows.length - 3}` }];
    }
    return rows;
  }

  function createPresetSubIcon(kind) {
    if (kind === 'calendar') return createSvgIcon(FA_CALENDAR_D, '0 0 448 512');
    if (kind === 'user') return createSvgIcon(FA_USER_D, '0 0 448 512');
    if (kind === 'layers') return createSvgIcon(FA_LAYERS_D, '0 0 576 512');
    if (kind === 'filter') return createSvgIcon(FA_FILTER_D, '0 0 512 512');
    return null;
  }

  function openPresetsPopover(btnEl) {
    if (document.getElementById(PRESETS_POPOVER_ID)) {
      closePresetsPopover();
      return;
    }
    closeModal();
    closeStagePopover();
    closeLastAttemptPopover();
    closePresetsPopover();
    ensureButtonStyles();

    const rect = btnEl.getBoundingClientRect();
    const popWidth = 310;
    const topPx = Math.round(rect.bottom + 8);
    const leftPx = Math.max(12, Math.min(Math.round(rect.right - popWidth), window.innerWidth - popWidth - 12));

    const pop = document.createElement('div');
    pop.id = PRESETS_POPOVER_ID;
    pop.setAttribute('role', 'menu');
    pop.setAttribute('aria-label', 'Filter Presets');
    pop.style.top = `${topPx}px`;
    pop.style.left = `${leftPx}px`;

    btnEl.setAttribute('aria-expanded', 'true');

    const listWrap = document.createElement('div');
    listWrap.className = 'dc-pp-list';

    const scopedPresets = getActivePresets();
    const visiblePresets = scopedPresets.filter((p) => !p.hiddenInMenu);

    if (visiblePresets.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'dc-pp-empty';
      empty.textContent =
        scopedPresets.length > 0 ? 'All saved presets are hidden' : 'No saved presets yet';
      listWrap.appendChild(empty);
    } else {
      for (const preset of visiblePresets) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'dc-pp-row dc-pp-preset';
        row.setAttribute('role', 'menuitem');

        const name = document.createElement('span');
        name.className = 'dc-pp-name';
        name.textContent = preset.name;

        const sub = document.createElement('span');
        sub.className = 'dc-pp-sub';
        const tokens = buildPresetSubtextTokens(preset);
        for (const tok of tokens) {
          const item = document.createElement('span');
          item.className = 'dc-pp-sub-item';
          const ico = createPresetSubIcon(tok.icon);
          if (ico) item.appendChild(ico);
          const txt = document.createElement('span');
          txt.textContent = tok.text;
          item.appendChild(txt);
          sub.appendChild(item);
        }

        row.append(name, sub);

        row.addEventListener('click', async (e) => {
          if (!e.isTrusted) return;
          e.preventDefault();
          e.stopPropagation();
          closePresetsPopover();
          await applySavedPreset(preset);
        });
        listWrap.appendChild(row);
      }
    }

    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'dc-pp-actions';

    const saveRow = document.createElement('button');
    saveRow.type = 'button';
    saveRow.className = 'dc-pp-row dc-pp-action';
    saveRow.setAttribute('role', 'menuitem');
    const saveName = document.createElement('span');
    saveName.className = 'dc-pp-name';
    saveName.textContent = 'Save Filters';
    saveRow.appendChild(saveName);
    saveRow.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      e.preventDefault();
      e.stopPropagation();
      closePresetsPopover();
      openSavePresetModal();
    });

    const manageRow = document.createElement('button');
    manageRow.type = 'button';
    manageRow.className = 'dc-pp-row dc-pp-action';
    manageRow.setAttribute('role', 'menuitem');
    const manageName = document.createElement('span');
    manageName.className = 'dc-pp-name';
    manageName.textContent = 'Manage Presets';
    manageRow.appendChild(manageName);
    manageRow.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      e.preventDefault();
      e.stopPropagation();
      closePresetsPopover();
      openPresetsModal();
    });

    actionsWrap.append(saveRow, manageRow);
    pop.append(listWrap, actionsWrap);

    const onDocMouseDown = (e) => {
      if (!pop.contains(e.target) && !btnEl.contains(e.target)) {
        closePresetsPopover();
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closePresetsPopover();
        btnEl.focus();
      }
    };
    const cleanup = () => {
      btnEl.setAttribute('aria-expanded', 'false');
      document.removeEventListener('mousedown', onDocMouseDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
      const el = document.getElementById(PRESETS_POPOVER_ID);
      if (el) el.remove();
    };
    activePresetsPopoverCleanup = cleanup;

    document.addEventListener('mousedown', onDocMouseDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    document.body.appendChild(pop);
  }

  function openSavePresetModal(editingPreset = null) {
    ensureButtonStyles();
    closeModal();
    closeStagePopover();
    closeLastAttemptPopover();
    closePresetsPopover();

    const scope = getPresetsScope();
    const isLeadsView = scope === 'leads';
    const isEditing = Boolean(editingPreset && editingPreset.id);
    const triggerEl = document.getElementById(PRESETS_BTN_ID);
    let modalAlive = true;
    let snapshot = isEditing
      ? {
          filters: editingPreset.filters ? JSON.parse(JSON.stringify(editingPreset.filters)) : {},
          activeFilters: Array.isArray(editingPreset.activeFilters)
            ? [...editingPreset.activeFilters]
            : null,
          excludedStages: normalizeExcludedStages(
            editingPreset.excludedStages ?? editingPreset.stageExclusions
          ),
          lastAttemptFilter: isLeadsView
            ? normalizeLastAttemptFilter(editingPreset.lastAttemptFilter)
            : null
        }
      : null;

    const backdrop = document.createElement('div');
    backdrop.id = PRESETS_MODAL_ID;
    backdrop.className = 'dc-native-presets';

    const dialog = document.createElement('section');
    dialog.className = 'dc-preset-dialog';
    dialog.dataset.mode = 'save';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', isEditing ? 'Edit Preset' : 'Save Filters');

    const header = document.createElement('header');
    header.className = 'dc-preset-header';
    const heading = document.createElement('h2');
    heading.textContent = isEditing ? 'Edit Preset' : 'Save Filters';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'dc-preset-close';
    closeBtn.textContent = '✕';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.addEventListener('click', () => cleanup());
    header.append(heading, closeBtn);

    const form = document.createElement('form');
    form.className = 'dc-preset-form';

    const body = document.createElement('div');
    body.className = 'dc-preset-body';

    const nameLabel = document.createElement('label');
    nameLabel.setAttribute('for', 'dc-preset-name-input');
    nameLabel.textContent = 'Preset Name';

    const nameInput = document.createElement('input');
    nameInput.id = 'dc-preset-name-input';
    nameInput.type = 'text';
    nameInput.placeholder = isLeadsView ? 'e.g. Active 90d Internet' : 'e.g. Confirmed This Week';
    nameInput.maxLength = 64;
    nameInput.required = true;
    if (isEditing) nameInput.value = editingPreset.name || '';

    let currentRollingValue = isEditing && editingPreset.rollingDate ? editingPreset.rollingDate : 'keep';
    let availableLeadsFilters = {};
    let availableApptItems = [];
    let activeEditorKey = null;
    let activeEditorAnchor = null;
    let activeFieldPopCleanup = null;

    const BUILTIN_DAY_VALUES = new Set([7, 14, 15, 30, 60, 90]);

    const getEffectiveRollingValue = () => currentRollingValue || 'keep';

    const getDateMenuOptions = () => {
      const baseOptions = isLeadsView ? ROLLING_DATE_OPTIONS : APPT_ROLLING_DATE_OPTIONS;
      const spanDays = computeCustomDateSpanDays(snapshot, isLeadsView);
      const compactRange = isLeadsView
        ? formatCompactDateRange(snapshot?.filters?.date)
        : snapshot?.filters?.appointmentDate?.type === 'Custom'
          ? formatCompactDateRange({
              dateFrom: snapshot?.filters?.appointmentDate?.startDate,
              dateTo: snapshot?.filters?.appointmentDate?.endDate,
              identifier: 'custom'
            })
          : snapshot?.filters?.appointmentDate?.type || '';
      const out = [];
      for (const opt of baseOptions) {
        if (opt.value === 'rolling-custom') continue;
        if (opt.value === 'keep') {
          out.push({
            value: 'keep',
            label: compactRange ? `Keep specific dates (${compactRange})` : opt.label
          });
          if (spanDays && !BUILTIN_DAY_VALUES.has(spanDays)) {
            out.push({
              value: `rolling-days:${spanDays}`,
              label: `Rolling: Last ${spanDays} ${spanDays === 1 ? 'day' : 'days'} (from selection)`
            });
          }
        } else {
          out.push(opt);
        }
      }
      return out;
    };

    const LEADS_CATEGORY_META = [
      ['date', 'Date'],
      ['stages', 'Stages'],
      ['lastAttempt', 'Last Attempt'],
      ['users', 'Users'],
      ['sources', 'Source'],
      ['stores', 'Store'],
      ['teams', 'Team'],
      ['tags', 'Tags'],
      ['customerTags', 'Customer Tags'],
      ['vehicleStatuses', 'New/Used'],
      ['years', 'Year'],
      ['makes', 'Make'],
      ['models', 'Model'],
      ['mileages', 'Mileage']
    ];

    const CATEGORY_ID_FIELD = {
      users: 'userId',
      stores: 'storeId',
      teams: 'teamId',
      sources: 'sourceType',
      makes: 'make',
      models: 'model',
      years: 'year',
      vehicleStatuses: 'status',
      tags: 'tagType',
      customerTags: 'customerTagId'
    };

    const getOptionIdentity = (item, catKey = '') => {
      if (item === null || item === undefined) return '';
      if (typeof item !== 'object') return String(item).toLowerCase();
      const preferredField = catKey && catKey.startsWith('appt:') ? 'value' : CATEGORY_ID_FIELD[catKey];
      const preferredVal = preferredField ? item[preferredField] : undefined;
      const id =
        preferredVal ??
        item.userId ??
        item.storeId ??
        item.teamId ??
        item.sourceType ??
        item.tagType ??
        item.customerTagId ??
        item.make ??
        item.model ??
        item.year ??
        item.status ??
        item.value ??
        item.id ??
        item.displayName ??
        item.name;
      return id !== undefined && id !== null ? String(id).toLowerCase() : JSON.stringify(item);
    };

    const getOptionFullLabel = (opt, catKey = '') => {
      if (opt === null || opt === undefined) return '';
      if (typeof opt !== 'object') return String(opt);
      const raw =
        opt.displayName ??
        opt.fullName ??
        opt.name ??
        opt.label ??
        opt.title ??
        opt.make ??
        opt.model ??
        opt.year ??
        opt.status ??
        opt.value ??
        getOptionIdentity(opt, catKey);
      return String(raw ?? '').trim();
    };

    const ensureActiveKey = (key) => {
      if (!snapshot) return;
      if (!Array.isArray(snapshot.activeFilters)) snapshot.activeFilters = [];
      if (!snapshot.activeFilters.some((k) => String(k || '').toLowerCase() === key.toLowerCase())) {
        snapshot.activeFilters.push(key);
      }
    };

    const closeFieldDropdown = () => {
      if (activeFieldPopCleanup) {
        const fn = activeFieldPopCleanup;
        activeFieldPopCleanup = null;
        fn();
      }
      const existingPop = document.getElementById('dc-preset-field-dropdown');
      if (existingPop) existingPop.remove();
      activeEditorKey = null;
      activeEditorAnchor = null;
    };

    const summaryHead = document.createElement('div');
    summaryHead.className = 'dc-preset-summary-head';

    const summaryLabel = document.createElement('label');
    summaryLabel.textContent = 'Active Filters';
    summaryHead.appendChild(summaryLabel);

    const summaryActions = document.createElement('div');
    summaryActions.className = 'dc-preset-summary-actions';

    let useCurrentBtn = null;
    if (isEditing) {
      useCurrentBtn = document.createElement('button');
      useCurrentBtn.type = 'button';
      useCurrentBtn.className = 'dc-preset-link-btn';
      useCurrentBtn.textContent = 'Use current';
      useCurrentBtn.title = 'Replace preset filters with current page filters';
      useCurrentBtn.addEventListener('click', (e) => {
        if (!e.isTrusted) return;
        closeFieldDropdown();
        loadCurrentPageFilters(false);
      });
      summaryActions.appendChild(useCurrentBtn);
    }

    const addFilterBtn = document.createElement('button');
    addFilterBtn.type = 'button';
    addFilterBtn.className = 'dc-preset-add-btn';
    addFilterBtn.textContent = '+';
    addFilterBtn.title = 'Add filter';
    addFilterBtn.setAttribute('aria-label', 'Add filter');
    addFilterBtn.addEventListener('click', (e) => {
      if (!e.isTrusted || !snapshot) return;
      if (activeEditorKey === 'add-menu') {
        closeFieldDropdown();
        renderSummary();
      } else {
        openFieldDropdown('add-menu', addFilterBtn);
      }
    });
    summaryActions.appendChild(addFilterBtn);
    summaryHead.appendChild(summaryActions);

    const summaryList = document.createElement('dl');
    summaryList.className = 'dc-preset-summary';

    const errorEl = document.createElement('p');
    errorEl.className = 'dc-preset-error';
    errorEl.setAttribute('role', 'alert');

    const findLiveAnchor = (key, fallback) => {
      if (key === 'add-menu') return addFilterBtn;
      if (key) {
        for (const btn of summaryList.querySelectorAll('button.dc-preset-summary-edit')) {
          if (btn.dataset.filterKey === key) return btn;
        }
      }
      if (fallback?.isConnected) return fallback;
      return addFilterBtn;
    };

    const openFieldDropdown = (key, anchorBtn) => {
      closeFieldDropdown();
      if (!key || !snapshot) return;
      activeEditorKey = key;
      renderSummary();
      const liveAnchor = findLiveAnchor(key, anchorBtn);
      if (!liveAnchor) return;
      activeEditorAnchor = liveAnchor;

      const pop = document.createElement('div');
      pop.id = 'dc-preset-field-dropdown';
      pop.className = 'dc-preset-field-dropdown';
      pop.setAttribute('role', 'dialog');

      const positionDropdown = () => {
        const anchor = findLiveAnchor(key, liveAnchor);
        if (!anchor || !anchor.isConnected) return;
        activeEditorAnchor = anchor;
        const rect = anchor.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return;
        const popWidth = key === 'add-menu' ? 220 : Math.max(290, Math.min(360, Math.round(rect.width)));
        pop.style.width = `${popWidth}px`;
        const leftPx = Math.max(12, Math.min(Math.round(rect.left), window.innerWidth - popWidth - 12));
        const spaceBelow = window.innerHeight - rect.bottom - 12;
        pop.style.top = '';
        pop.style.bottom = '';
        if (spaceBelow < 220 && rect.top > 240) {
          pop.style.bottom = `${Math.round(window.innerHeight - rect.top + 6)}px`;
        } else {
          pop.style.top = `${Math.round(rect.bottom + 6)}px`;
        }
        pop.style.left = `${leftPx}px`;
      };
      positionDropdown();

      if (key === 'add-menu') {
        const listEl = document.createElement('div');
        listEl.className = 'dc-pfd-menu';
        const entries = [];
        if (isLeadsView) {
          for (const [k, label] of LEADS_CATEGORY_META) {
            if ((k === 'stages' || k === 'lastAttempt') && !featureFlags.enableStageFilter) continue;
            entries.push([k, label]);
          }
        } else {
          entries.push(['appointmentDate', 'Date']);
          const seenAppt = new Set();
          for (const cat of availableApptItems) {
            if (cat?.keyValue && !seenAppt.has(cat.keyValue)) {
              seenAppt.add(cat.keyValue);
              entries.push([`appt:${cat.keyValue}`, cat.keyValue]);
            }
          }
          if (Array.isArray(snapshot.filters?.appointmentItems)) {
            for (const cat of snapshot.filters.appointmentItems) {
              if (cat?.keyValue && !seenAppt.has(cat.keyValue)) {
                seenAppt.add(cat.keyValue);
                entries.push([`appt:${cat.keyValue}`, cat.keyValue]);
              }
            }
          }
        }
        for (const [k, label] of entries) {
          const itemBtn = document.createElement('button');
          itemBtn.type = 'button';
          itemBtn.className = 'dc-pfd-item';
          itemBtn.textContent = label;
          itemBtn.addEventListener('click', (e) => {
            if (!e.isTrusted) return;
            if (k === 'date' || k === 'appointmentDate') {
              if (currentRollingValue === 'keep' && !snapshot.filters?.date && !snapshot.filters?.appointmentDate) {
                currentRollingValue = isLeadsView ? 'this-month' : 'appt-this-week';
                renderSummary();
              }
            }
            openFieldDropdown(k, addFilterBtn);
          });
          listEl.appendChild(itemBtn);
        }
        pop.appendChild(listEl);
      } else if (key === 'date' || key === 'appointmentDate') {
        const listEl = document.createElement('div');
        listEl.className = 'dc-pfd-menu';
        for (const opt of getDateMenuOptions()) {
          const itemBtn = document.createElement('button');
          itemBtn.type = 'button';
          itemBtn.className =
            currentRollingValue === opt.value ? 'dc-pfd-item is-selected' : 'dc-pfd-item';
          itemBtn.textContent = opt.label;
          itemBtn.addEventListener('click', (e) => {
            if (!e.isTrusted) return;
            currentRollingValue = opt.value;
            closeFieldDropdown();
            renderSummary();
          });
          listEl.appendChild(itemBtn);
        }
        const customRow = document.createElement('div');
        customRow.className = 'dc-pfd-custom-days';
        const customMatch = String(currentRollingValue || '').match(/^rolling-days:(\d+)$/);
        const prefix = document.createElement('span');
        prefix.textContent = 'Last';
        const numIn = document.createElement('input');
        numIn.type = 'number';
        numIn.min = '1';
        numIn.max = '730';
        numIn.value = customMatch ? customMatch[1] : '15';
        numIn.setAttribute('aria-label', 'Rolling days count');
        const suffix = document.createElement('span');
        suffix.textContent = 'days';
        const applyDaysBtn = document.createElement('button');
        applyDaysBtn.type = 'button';
        applyDaysBtn.className = 'dc-pfd-apply-sm';
        applyDaysBtn.textContent = 'Set';
        applyDaysBtn.addEventListener('click', (e) => {
          if (!e.isTrusted) return;
          const n = Number(numIn.value);
          if (!Number.isInteger(n) || n < 1 || n > 730) {
            numIn.focus();
            return;
          }
          currentRollingValue = `rolling-days:${n}`;
          closeFieldDropdown();
          renderSummary();
        });
        customRow.append(prefix, numIn, suffix, applyDaysBtn);
        pop.append(listEl, customRow);
      } else if (key === 'stages') {
        const topRow = document.createElement('div');
        topRow.className = 'dc-pfd-top';
        const allBtn = document.createElement('button');
        allBtn.type = 'button';
        allBtn.className = 'dc-preset-link-btn';
        allBtn.textContent = 'All';
        allBtn.addEventListener('click', (e) => {
          if (!e.isTrusted) return;
          snapshot.excludedStages = [];
          renderSummary();
          openFieldDropdown('stages', anchorBtn);
        });
        const activeBtn = document.createElement('button');
        activeBtn.type = 'button';
        activeBtn.className = 'dc-preset-link-btn';
        activeBtn.textContent = 'Active only';
        activeBtn.addEventListener('click', (e) => {
          if (!e.isTrusted) return;
          snapshot.excludedStages = ['sold', 'delivered', 'dead', 'snoozed'];
          renderSummary();
          openFieldDropdown('stages', anchorBtn);
        });
        topRow.append(allBtn, activeBtn);

        const listEl = document.createElement('div');
        listEl.className = 'dc-pfd-checks';
        const exclSet = new Set(normalizeExcludedStages(snapshot.excludedStages));
        for (const st of LEAD_STAGES) {
          const lbl = document.createElement('label');
          lbl.className = 'dc-pfd-check';
          const sp = document.createElement('span');
          sp.textContent = st.label;
          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.checked = !exclSet.has(st.key);
          cb.addEventListener('change', () => {
            if (cb.checked) exclSet.delete(st.key);
            else exclSet.add(st.key);
            snapshot.excludedStages = Array.from(exclSet);
            renderSummary();
          });
          lbl.append(sp, cb);
          listEl.appendChild(lbl);
        }
        pop.append(topRow, listEl);
      } else if (key === 'lastAttempt') {
        const bodyEl = document.createElement('div');
        bodyEl.className = 'dc-pfd-attempt';
        const cur = snapshot.lastAttemptFilter || { mode: 'older', amount: 3, unit: 'days', includeNever: true };
        let dMode = cur.mode || 'older';
        let dAmount = cur.amount || 3;
        let dUnit = cur.unit || 'days';
        let dIncludeNever = cur.includeNever !== false;

        const commitAttempt = () => {
          snapshot.lastAttemptFilter =
            dMode === 'never'
              ? { mode: 'never' }
              : normalizeLastAttemptFilter({
                  mode: dMode,
                  amount: dAmount,
                  unit: dUnit,
                  includeNever: dIncludeNever
                });
          renderSummary();
        };

        const modeRow = document.createElement('div');
        modeRow.className = 'dc-preset-ie-modes';
        for (const [val, txt] of [
          ['older', 'Older than'],
          ['within', 'Within last'],
          ['never', 'Never']
        ]) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = val === dMode ? 'dc-preset-ie-chip is-active' : 'dc-preset-ie-chip';
          b.textContent = txt;
          b.addEventListener('click', (e) => {
            if (!e.isTrusted) return;
            dMode = val;
            commitAttempt();
            openFieldDropdown('lastAttempt', anchorBtn);
          });
          modeRow.appendChild(b);
        }
        bodyEl.appendChild(modeRow);

        if (dMode !== 'never') {
          const chips = document.createElement('div');
          chips.className = 'dc-preset-ie-chips';
          for (const q of [
            { amount: 1, unit: 'today', label: 'Today' },
            { amount: 24, unit: 'hours', label: '24h' },
            { amount: 3, unit: 'days', label: '3d' },
            { amount: 7, unit: 'days', label: '7d' },
            { amount: 14, unit: 'days', label: '14d' },
            { amount: 30, unit: 'days', label: '30d' }
          ]) {
            const c = document.createElement('button');
            c.type = 'button';
            c.className =
              dAmount === q.amount && dUnit === q.unit ? 'dc-preset-ie-chip is-active' : 'dc-preset-ie-chip';
            c.textContent = q.label;
            c.addEventListener('click', (e) => {
              if (!e.isTrusted) return;
              dAmount = q.amount;
              dUnit = q.unit;
              commitAttempt();
              openFieldDropdown('lastAttempt', anchorBtn);
            });
            chips.appendChild(c);
          }
          bodyEl.appendChild(chips);

          if (dUnit === 'today') {
            const hint = document.createElement('div');
            hint.className = 'dc-attempt-hint';
            hint.textContent =
              dMode === 'older'
                ? 'Hides leads attempted since 12:00 AM today.'
                : 'Shows leads attempted since 12:00 AM today.';
            bodyEl.appendChild(hint);
          }

          const custom = document.createElement('div');
          custom.className = 'dc-preset-custom-days';
          const numIn = document.createElement('input');
          numIn.type = 'number';
          numIn.min = '1';
          numIn.max = dUnit === 'hours' ? '8760' : '3650';
          numIn.value = String(dUnit === 'today' ? 3 : dAmount);
          const attemptErrEl = document.createElement('div');
          attemptErrEl.className = 'dc-preset-error';
          attemptErrEl.setAttribute('role', 'alert');
          const validateAndCommitNum = () => {
            if (dUnit === 'today') {
              dUnit = unitSel.value === 'hours' ? 'hours' : 'days';
            }
            const maxVal = dUnit === 'hours' ? 8760 : 3650;
            numIn.max = String(maxVal);
            const rawStr = numIn.value.trim();
            const n = Math.round(Number(rawStr));
            if (!rawStr || !Number.isFinite(n) || n < 1 || n > maxVal) {
              attemptErrEl.textContent = `Enter 1–${maxVal} ${dUnit}.`;
              return;
            }
            attemptErrEl.textContent = '';
            dAmount = n;
            commitAttempt();
          };
          numIn.addEventListener('input', validateAndCommitNum);
          const unitSel = document.createElement('select');
          for (const u of ['days', 'hours']) {
            const o = document.createElement('option');
            o.value = u;
            o.textContent = u;
            unitSel.appendChild(o);
          }
          unitSel.value = dUnit === 'hours' ? 'hours' : 'days';
          unitSel.addEventListener('change', () => {
            dUnit = unitSel.value === 'hours' ? 'hours' : 'days';
            validateAndCommitNum();
          });
          custom.append(numIn, unitSel);
          bodyEl.append(custom, attemptErrEl);

          if (dMode === 'older') {
            const chkLbl = document.createElement('label');
            chkLbl.className = 'dc-pfd-check';
            const sp = document.createElement('span');
            sp.textContent = 'Include never attempted';
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.checked = dIncludeNever;
            cb.addEventListener('change', () => {
              dIncludeNever = cb.checked;
              commitAttempt();
            });
            chkLbl.append(sp, cb);
            bodyEl.appendChild(chkLbl);
          }
        }
        commitAttempt();
        pop.appendChild(bodyEl);
      } else {
        // Native Leads or Appointments multi-select dropdown
        const isApptCat = key.startsWith('appt:');
        const catKey = isApptCat ? key.slice(5) : key;
        const catLabel = isApptCat
          ? catKey
          : LEADS_CATEGORY_META.find(([k]) => k === catKey)?.[1] || catKey;

        const currentSelected = isApptCat
          ? Array.isArray(snapshot.filters?.appointmentItems)
            ? snapshot.filters.appointmentItems.find((c) => c?.keyValue === catKey)?.options || []
            : []
          : Array.isArray(snapshot.filters?.[catKey])
            ? snapshot.filters[catKey]
            : [];

        const availableList = isApptCat
          ? availableApptItems.find((c) => c?.keyValue === catKey)?.options || []
          : Array.isArray(availableLeadsFilters?.[catKey])
            ? availableLeadsFilters[catKey]
            : [];

        const mergedMap = new Map();
        for (const item of [...currentSelected, ...availableList]) {
          const id = getOptionIdentity(item, key);
          if (id && !mergedMap.has(id)) mergedMap.set(id, item);
        }
        const allOptions = Array.from(mergedMap.values());
        const selectedIds = new Set(currentSelected.map((o) => getOptionIdentity(o, key)));

        if (allOptions.length === 0) {
          const empty = document.createElement('div');
          empty.className = 'dc-pfd-empty';
          empty.textContent = 'No options loaded for this filter.';
          pop.appendChild(empty);
        } else {
          let searchIn = null;
          if (allOptions.length > 5) {
            const sWrap = document.createElement('div');
            sWrap.className = 'dc-pfd-search-wrap';
            searchIn = document.createElement('input');
            searchIn.type = 'search';
            searchIn.className = 'dc-pfd-search';
            searchIn.placeholder = `Search ${catLabel.toLowerCase()}...`;
            sWrap.appendChild(searchIn);
            pop.appendChild(sWrap);
          }

          const listEl = document.createElement('div');
          listEl.className = 'dc-pfd-checks';
          pop.appendChild(listEl);

          const renderOptions = () => {
            listEl.replaceChildren();
            const q = (searchIn?.value || '').trim().toLowerCase();
            for (const opt of allOptions) {
              const labelText = getOptionFullLabel(opt, key) || String(getOptionIdentity(opt, key));
              if (q && !labelText.toLowerCase().includes(q)) continue;
              const id = getOptionIdentity(opt, key);
              const lbl = document.createElement('label');
              lbl.className = 'dc-pfd-check';
              const sp = document.createElement('span');
              sp.textContent = labelText;
              const cb = document.createElement('input');
              cb.type = 'checkbox';
              cb.checked = selectedIds.has(id);
              cb.addEventListener('change', () => {
                if (cb.checked) selectedIds.add(id);
                else selectedIds.delete(id);
                const nextSelected = allOptions.filter((o) => selectedIds.has(getOptionIdentity(o, key)));
                if (!snapshot.filters) snapshot.filters = {};
                if (isApptCat) {
                  const others = (
                    Array.isArray(snapshot.filters.appointmentItems) ? snapshot.filters.appointmentItems : []
                  ).filter((c) => c?.keyValue !== catKey);
                  if (nextSelected.length > 0) {
                    others.push({
                      keyValue: catKey,
                      options: nextSelected.map((o) => ({
                        displayName: typeof o.displayName === 'string' ? o.displayName : getOptionFullLabel(o, key),
                        value: o.value,
                        isSelected: true
                      }))
                    });
                    ensureActiveKey(key);
                  }
                  snapshot.filters.appointmentItems = others;
                } else {
                  if (nextSelected.length > 0) {
                    snapshot.filters[catKey] = nextSelected;
                    ensureActiveKey(catKey);
                  } else {
                    delete snapshot.filters[catKey];
                    if (Array.isArray(snapshot.activeFilters)) {
                      snapshot.activeFilters = snapshot.activeFilters.filter(
                        (k) => String(k || '').toLowerCase() !== catKey.toLowerCase()
                      );
                    }
                  }
                }
                renderSummary();
              });
              lbl.append(sp, cb);
              listEl.appendChild(lbl);
            }
          };

          if (searchIn) searchIn.addEventListener('input', renderOptions);
          renderOptions();
        }
      }

      const onOutside = (e) => {
        const curAnchor = findLiveAnchor(key, liveAnchor);
        if (!pop.contains(e.target) && (!curAnchor || !curAnchor.contains(e.target))) {
          closeFieldDropdown();
          // Avoid rebuilding summaryList on mousedown if the click targets another row/remove button
          // so that button's click event fires immediately on the first click.
          if (summaryList.contains(e.target)) {
            for (const b of summaryList.querySelectorAll('button.dc-preset-summary-edit.is-open')) {
              b.classList.remove('is-open');
            }
          } else {
            renderSummary();
          }
        }
      };
      const timer = window.setTimeout(() => {
        document.addEventListener('mousedown', onOutside, true);
      }, 0);
      window.addEventListener('resize', positionDropdown);
      summaryList.addEventListener('scroll', positionDropdown, { passive: true });
      activeFieldPopCleanup = () => {
        window.clearTimeout(timer);
        document.removeEventListener('mousedown', onOutside, true);
        window.removeEventListener('resize', positionDropdown);
        summaryList.removeEventListener('scroll', positionDropdown);
      };

      document.body.appendChild(pop);
    };

    const renderSummary = () => {
      summaryList.replaceChildren();
      if (!snapshot) {
        const dt = document.createElement('dt');
        dt.textContent = 'Status';
        const dd = document.createElement('dd');
        dd.textContent = 'Loading filters…';
        summaryList.append(dt, dd);
        return;
      }
      const rows = buildPresetDetailRows({
        filters: snapshot.filters,
        activeFilters: snapshot.activeFilters,
        rollingDate: getEffectiveRollingValue(),
        excludedStages: snapshot.excludedStages,
        lastAttemptFilter: snapshot.lastAttemptFilter
      });
      if (rows.length === 0) {
        const dt = document.createElement('dt');
        dt.textContent = 'Filters';
        const dd = document.createElement('dd');
        dd.textContent = isLeadsView
          ? 'All leads (no active filters)'
          : 'All appointments (no active filters)';
        summaryList.append(dt, dd);
        return;
      }
      for (const r of rows) {
        const dt = document.createElement('dt');
        dt.textContent = r.category;
        const dd = document.createElement('dd');
        dd.className = 'dc-preset-summary-val';
        const valBtn = document.createElement('button');
        valBtn.type = 'button';
        valBtn.dataset.filterKey = r.key || '';
        valBtn.className =
          activeEditorKey === r.key ? 'dc-preset-summary-edit is-open' : 'dc-preset-summary-edit';
        const valText = document.createElement('span');
        valText.className = 'dc-preset-summary-edit-text';
        valText.textContent = r.text;
        const valCaret = document.createElement('span');
        valCaret.className = 'dc-preset-summary-edit-caret';
        valCaret.textContent = '▾';
        valBtn.append(valText, valCaret);
        valBtn.addEventListener('click', (e) => {
          if (!e.isTrusted || !snapshot) return;
          if (activeEditorKey === r.key) {
            closeFieldDropdown();
            renderSummary();
          } else {
            openFieldDropdown(r.key, valBtn);
          }
        });
        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'dc-preset-summary-rm';
        removeBtn.textContent = '✕';
        removeBtn.title = `Remove ${r.category}`;
        removeBtn.setAttribute('aria-label', `Remove ${r.category}`);
        removeBtn.addEventListener('click', (e) => {
          if (!e.isTrusted || !snapshot) return;
          if (activeEditorKey === r.key) closeFieldDropdown();
          if (r.key === 'stages') {
            snapshot.excludedStages = [];
          } else if (r.key === 'lastAttempt') {
            snapshot.lastAttemptFilter = null;
          } else if (r.key === 'date' || r.key === 'appointmentDate') {
            if (snapshot.filters) {
              delete snapshot.filters.date;
              delete snapshot.filters.appointmentDate;
            }
            if (Array.isArray(snapshot.activeFilters)) {
              snapshot.activeFilters = snapshot.activeFilters.filter(
                (k) => !['date', 'appointmentdate'].includes(String(k || '').toLowerCase())
              );
            }
            currentRollingValue = 'keep';
          } else if (r.key && r.key.startsWith('appt:')) {
            const catName = r.key.slice(5);
            if (Array.isArray(snapshot.filters?.appointmentItems)) {
              snapshot.filters.appointmentItems = snapshot.filters.appointmentItems.filter(
                (cat) => cat?.keyValue !== catName
              );
            }
            if (Array.isArray(snapshot.activeFilters)) {
              snapshot.activeFilters = snapshot.activeFilters.filter((k) => k !== r.key);
            }
          } else if (r.key) {
            if (snapshot.filters) delete snapshot.filters[r.key];
            if (Array.isArray(snapshot.activeFilters)) {
              snapshot.activeFilters = snapshot.activeFilters.filter(
                (k) => String(k || '').toLowerCase() !== r.key.toLowerCase()
              );
            }
          }
          renderSummary();
        });
        dd.append(valBtn, removeBtn);
        summaryList.append(dt, dd);
      }
    };

    const loadCurrentPageFilters = (availableOnly = false) => {
      if (!hasValidRuntime()) {
        if (!availableOnly) {
          errorEl.textContent = 'Extension was updated — refresh this DriveCentric tab to reconnect.';
        }
        return;
      }
      if (!availableOnly && useCurrentBtn) useCurrentBtn.disabled = true;
      chrome.runtime
        .sendMessage({ type: 'DC_GET_PIPELINE_FILTERS', viewType: scope })
        .then((res) => {
          if (!modalAlive) return;
          if (!res?.ok) {
            if (!availableOnly) errorEl.textContent = res?.error || 'Could not read current filters.';
            return;
          }
          if (res.result?.availableFilters && typeof res.result.availableFilters === 'object') {
            availableLeadsFilters = res.result.availableFilters;
          }
          if (Array.isArray(res.result?.availableAppointmentItems)) {
            availableApptItems = res.result.availableAppointmentItems;
          }
          if (availableOnly) {
            if (activeEditorKey && activeEditorAnchor?.isConnected) {
              openFieldDropdown(activeEditorKey, activeEditorAnchor);
            }
            return;
          }
          errorEl.textContent = '';
          snapshot = {
            filters: res.result?.filters || {},
            activeFilters: Array.isArray(res.result?.activeFilters) ? res.result.activeFilters : [],
            excludedStages: featureFlags.enableStageFilter ? [...getActiveExcludedStages(scope)] : [],
            lastAttemptFilter:
              isLeadsView && featureFlags.enableStageFilter
                ? normalizeLastAttemptFilter(activeLastAttemptFilter)
                : null
          };
          currentRollingValue = 'keep';
          saveBtn.disabled = false;
          renderSummary();
        })
        .catch(() => {
          if (!modalAlive || availableOnly) return;
          errorEl.textContent = 'Could not read current filters — refresh this tab.';
        })
        .finally(() => {
          if (modalAlive && useCurrentBtn) useCurrentBtn.disabled = false;
        });
    };

    renderSummary();

    body.append(nameLabel, nameInput, summaryHead, summaryList, errorEl);

    const footer = document.createElement('footer');
    footer.className = 'dc-preset-footer';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'dc-preset-secondary';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('click', () => {
      if (isEditing) {
        openPresetsModal();
      } else {
        cleanup();
      }
    });

    const saveBtn = document.createElement('button');
    saveBtn.type = 'submit';
    saveBtn.className = 'dc-preset-primary';
    saveBtn.textContent = 'Save';
    saveBtn.disabled = !isEditing;

    footer.append(cancelBtn, saveBtn);
    form.append(body, footer);
    dialog.append(header, form);
    backdrop.appendChild(dialog);

    const onEsc = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (activeEditorKey) {
          closeFieldDropdown();
          renderSummary();
          return;
        }
        cleanup();
      }
    };
    const cleanup = () => {
      closeFieldDropdown();
      modalAlive = false;
      activeModalCleanup = null;
      document.removeEventListener('keydown', onEsc, true);
      const existing = document.getElementById(PRESETS_MODAL_ID);
      if (existing) existing.remove();
      if (triggerEl?.isConnected) triggerEl.focus();
    };
    activeModalCleanup = cleanup;

    backdrop.addEventListener('mousedown', (e) => {
      if (e.target === backdrop) cleanup();
    });
    document.addEventListener('keydown', onEsc, true);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!e.isTrusted) return;
      errorEl.textContent = '';
      const name = nameInput.value.trim();
      if (!name) {
        errorEl.textContent = 'Enter a preset name.';
        nameInput.focus();
        return;
      }
      if (!snapshot) {
        errorEl.textContent = 'Still loading active filters…';
        return;
      }
      const effectiveRolling = getEffectiveRollingValue();
      saveBtn.disabled = true;
      try {
        const currentPresets = getActivePresets(scope);
        const prevPresets = [...currentPresets];
        const rawSnapFilters = snapshot.filters && typeof snapshot.filters === 'object' ? snapshot.filters : {};
        const snapActiveList = Array.isArray(snapshot.activeFilters) ? snapshot.activeFilters : null;
        const cleanedFilters = {};
        const cleanedActiveFilters = [];
        if (isLeadsView) {
          for (const [k, v] of Object.entries(rawSnapFilters)) {
            if (!isKeyActiveInPreset(k, snapActiveList)) continue;
            const isPresent = Array.isArray(v) ? v.length > 0 : Boolean(v);
            if (!isPresent) continue;
            cleanedFilters[k] = v;
            cleanedActiveFilters.push(k);
          }
        } else {
          if (Array.isArray(rawSnapFilters.appointmentItems) && rawSnapFilters.appointmentItems.length > 0) {
            cleanedFilters.appointmentItems = rawSnapFilters.appointmentItems;
            for (const cat of rawSnapFilters.appointmentItems) {
              if (cat?.keyValue) cleanedActiveFilters.push(`appt:${cat.keyValue}`);
            }
          }
          if (rawSnapFilters.appointmentDate && typeof rawSnapFilters.appointmentDate === 'object') {
            cleanedFilters.appointmentDate = rawSnapFilters.appointmentDate;
            cleanedActiveFilters.push('appointmentDate');
          }
        }

        if (isEditing) {
          setActivePresets(
            currentPresets.map((p) =>
              p.id === editingPreset.id
                ? {
                    ...p,
                    name,
                    filters: cleanedFilters,
                    activeFilters: cleanedActiveFilters,
                    rollingDate: getEffectiveRollingValue(),
                    excludedStages: [...snapshot.excludedStages],
                    lastAttemptFilter: isLeadsView
                      ? normalizeLastAttemptFilter(snapshot.lastAttemptFilter)
                      : null
                  }
                : p
            ),
            scope
          );
          const ok = await saveFilterPresets(scope);
          if (!ok) {
            setActivePresets(prevPresets, scope);
            errorEl.textContent = 'Could not save preset to browser storage (quota or permission error).';
            saveBtn.disabled = false;
            return;
          }
          openPresetsModal();
          showBanner(`Updated preset "${name}".`, 'success', { durationMs: 3000 });
        } else {
          if (currentPresets.length >= MAX_SAVED_PRESETS) {
            const exists = currentPresets.some((p) => p.name.toLowerCase() === name.toLowerCase());
            if (!exists) {
              errorEl.textContent = `Maximum of ${MAX_SAVED_PRESETS} presets reached. Delete one in Manage Presets first.`;
              saveBtn.disabled = false;
              return;
            }
          }
          const preset = {
            id: `preset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name,
            filters: cleanedFilters,
            activeFilters: cleanedActiveFilters,
            rollingDate: getEffectiveRollingValue(),
            excludedStages: [...snapshot.excludedStages],
            lastAttemptFilter: isLeadsView
              ? normalizeLastAttemptFilter(snapshot.lastAttemptFilter)
              : null,
            hiddenInMenu: false,
            createdAt: new Date().toISOString()
          };
          setActivePresets(
            [preset, ...currentPresets.filter((p) => p.name.toLowerCase() !== name.toLowerCase())],
            scope
          );
          const ok = await saveFilterPresets(scope);
          if (!ok) {
            setActivePresets(prevPresets, scope);
            errorEl.textContent = 'Could not save preset to browser storage (quota or permission error).';
            saveBtn.disabled = false;
            return;
          }
          cleanup();
          showBanner(`Saved preset "${name}".`, 'success', { durationMs: 3000 });
        }
      } catch {
        errorEl.textContent = 'Could not save preset — refresh this tab and try again.';
        saveBtn.disabled = false;
      }
    });

    document.body.appendChild(backdrop);
    nameInput.focus();
    if (isEditing) nameInput.select();

    if (!isEditing) {
      loadCurrentPageFilters(false);
    } else {
      loadCurrentPageFilters(true);
    }
  }

  function openPresetsModal() {
    ensureButtonStyles();
    closeModal();
    closeStagePopover();
    closeLastAttemptPopover();
    closePresetsPopover();

    const triggerEl = document.getElementById(PRESETS_BTN_ID);

    const backdrop = document.createElement('div');
    backdrop.id = PRESETS_MODAL_ID;
    backdrop.className = 'dc-native-presets';

    const dialog = document.createElement('section');
    dialog.className = 'dc-preset-dialog';
    dialog.dataset.mode = 'manage';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', 'Manage Presets');

    const header = document.createElement('header');
    header.className = 'dc-preset-header';
    const heading = document.createElement('h2');
    heading.textContent = 'Manage Presets';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'dc-preset-close';
    closeBtn.textContent = '✕';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.addEventListener('click', () => cleanup());
    header.append(heading, closeBtn);

    const body = document.createElement('div');
    body.className = 'dc-preset-body dc-manage-body';

    // Saved Presets List
    const listWrap = document.createElement('div');
    listWrap.className = 'dc-pm-list';

    const scope = getPresetsScope();
    let dragPresetId = null;

    function clearDropIndicators() {
      listWrap.querySelectorAll('.dc-pm-item').forEach((el) => {
        el.classList.remove('is-drop-before', 'is-drop-after', 'is-dragging');
      });
    }

    function renderPresetsList() {
      listWrap.replaceChildren();
      const presetsList = getActivePresets(scope);
      if (!presetsList.length) {
        const empty = document.createElement('div');
        empty.className = 'dc-preset-hint';
        empty.textContent = 'No saved presets yet. Set your DriveCentric filters, then click Save Filters.';
        listWrap.appendChild(empty);
        return;
      }

      for (const preset of presetsList) {
        const item = document.createElement('div');
        item.className = preset.hiddenInMenu ? 'dc-pm-item is-hidden-in-menu' : 'dc-pm-item';
        item.draggable = true;
        item.dataset.presetId = preset.id;

        item.addEventListener('dragstart', (e) => {
          if (!e.isTrusted || (e.target instanceof Element && e.target.closest('button'))) {
            e.preventDefault();
            return;
          }
          dragPresetId = preset.id;
          item.classList.add('is-dragging');
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', preset.id);
          }
        });

        item.addEventListener('dragover', (e) => {
          if (!dragPresetId || dragPresetId === preset.id) return;
          e.preventDefault();
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
          const rect = item.getBoundingClientRect();
          const dropAfter = e.clientY > rect.top + rect.height / 2;
          listWrap.querySelectorAll('.dc-pm-item').forEach((el) => {
            if (el !== item) el.classList.remove('is-drop-before', 'is-drop-after');
          });
          item.classList.toggle('is-drop-before', !dropAfter);
          item.classList.toggle('is-drop-after', dropAfter);
        });

        item.addEventListener('dragleave', () => {
          item.classList.remove('is-drop-before', 'is-drop-after');
        });

        item.addEventListener('drop', async (e) => {
          e.preventDefault();
          if (!e.isTrusted || !dragPresetId || dragPresetId === preset.id) {
            clearDropIndicators();
            return;
          }
          const rect = item.getBoundingClientRect();
          const dropAfter = e.clientY > rect.top + rect.height / 2;
          const current = getActivePresets(scope);
          const fromIdx = current.findIndex((p) => p.id === dragPresetId);
          const toIdx = current.findIndex((p) => p.id === preset.id);
          dragPresetId = null;
          clearDropIndicators();
          if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;

          const next = [...current];
          const [moved] = next.splice(fromIdx, 1);
          const insertIdx =
            fromIdx < toIdx ? (dropAfter ? toIdx : toIdx - 1) : dropAfter ? toIdx + 1 : toIdx;
          next.splice(insertIdx, 0, moved);
          setActivePresets(next, scope);
          await saveFilterPresets(scope);
          renderPresetsList();
        });

        item.addEventListener('dragend', () => {
          dragPresetId = null;
          clearDropIndicators();
        });

        const info = document.createElement('div');
        info.className = 'dc-pm-item-info';

        const pName = document.createElement('div');
        pName.className = 'dc-pm-item-name';
        pName.textContent = preset.name;

        const meta = document.createElement('div');
        meta.className = 'dc-pm-item-meta';
        const rows = buildPresetDetailRows(preset);
        meta.textContent =
          rows.length > 0
            ? rows.map((r) => r.text).join(' · ')
            : scope === 'appointments'
              ? 'All appointments'
              : 'All leads';
        info.append(pName, meta);

        const actions = document.createElement('div');
        actions.className = 'dc-pm-item-actions';

        const applyBtn = document.createElement('button');
        applyBtn.type = 'button';
        applyBtn.className = 'dc-preset-primary dc-preset-sm';
        applyBtn.textContent = 'Apply';
        applyBtn.addEventListener('click', async (e) => {
          if (!e.isTrusted) return;
          applyBtn.disabled = true;
          try {
            const ok = await applySavedPreset(preset);
            if (ok) cleanup();
          } finally {
            applyBtn.disabled = false;
          }
        });

        const visBtn = document.createElement('button');
        visBtn.type = 'button';
        visBtn.className = preset.hiddenInMenu ? 'dc-preset-icon-btn is-muted' : 'dc-preset-icon-btn';
        visBtn.setAttribute(
          'aria-label',
          preset.hiddenInMenu ? `Show ${preset.name} in dropdown` : `Hide ${preset.name} from dropdown`
        );
        visBtn.setAttribute('aria-pressed', String(!preset.hiddenInMenu));
        visBtn.appendChild(
          createSvgIcon(preset.hiddenInMenu ? FA_EYE_SLASH_D : FA_EYE_D, preset.hiddenInMenu ? '0 0 640 512' : '0 0 576 512')
        );
        visBtn.addEventListener('click', async (e) => {
          if (!e.isTrusted) return;
          preset.hiddenInMenu = !preset.hiddenInMenu;
          await saveFilterPresets(scope);
          renderPresetsList();
        });

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'dc-preset-icon-btn';
        editBtn.setAttribute('aria-label', `Edit ${preset.name}`);
        editBtn.appendChild(createSvgIcon(FA_PEN_D, '0 0 512 512'));
        editBtn.addEventListener('click', (e) => {
          if (!e.isTrusted) return;
          openSavePresetModal(preset);
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'dc-preset-close';
        delBtn.textContent = '✕';
        delBtn.setAttribute('aria-label', `Delete ${preset.name}`);
        delBtn.addEventListener('click', async (e) => {
          if (!e.isTrusted) return;
          setActivePresets(
            getActivePresets(scope).filter((p) => p.id !== preset.id),
            scope
          );
          await saveFilterPresets(scope);
          renderPresetsList();
        });

        actions.append(applyBtn, visBtn, editBtn, delBtn);
        item.append(info, actions);
        listWrap.appendChild(item);
      }
    }

    renderPresetsList();
    body.appendChild(listWrap);
    dialog.append(header, body);
    backdrop.appendChild(dialog);

    const onEsc = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        cleanup();
      }
    };
    const cleanup = () => {
      activeModalCleanup = null;
      document.removeEventListener('keydown', onEsc, true);
      const existing = document.getElementById(PRESETS_MODAL_ID);
      if (existing) existing.remove();
      if (triggerEl?.isConnected) triggerEl.focus();
    };
    activeModalCleanup = cleanup;

    backdrop.addEventListener('mousedown', (e) => {
      if (e.target === backdrop) cleanup();
    });
    document.addEventListener('keydown', onEsc, true);

    document.body.appendChild(backdrop);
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
      #${PRESETS_BTN_ID} {
        height: 36px;
        min-width: 0 !important;
        margin: 0 6px 0 0;
        padding: 0 12px !important;
        border: 0;
        border-radius: 4px !important;
        background: transparent;
        color: var(--color-text, #ffffff) !important;
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif !important;
        font-size: 16px !important;
        font-weight: 600 !important;
        letter-spacing: normal !important;
        line-height: 1 !important;
        text-transform: none !important;
        cursor: pointer;
        white-space: nowrap;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
        transition: background-color 140ms ease;
      }
      #${PRESETS_BTN_ID}:hover {
        background: var(--color-list-item-hover, #36383F);
      }
      #${PRESETS_BTN_ID}:focus-visible {
        outline: 2px solid var(--color-primary-bright, #7864AF);
        outline-offset: -2px;
      }
      #${PRESETS_POPOVER_ID} {
        position: fixed;
        z-index: 2147483645;
        width: 310px;
        border: 0;
        border-radius: 8px;
        background-color: var(--color-modal-background, #2A2C32);
        box-shadow: 0 24px 38px 3px rgba(0, 0, 0, 0.14);
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif;
        color: var(--color-text-dropdown, #FCFCFC);
        box-sizing: border-box;
        overflow: hidden;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
      }
      #${PRESETS_POPOVER_ID} *, #${PRESETS_POPOVER_ID} *::before, #${PRESETS_POPOVER_ID} *::after {
        box-sizing: border-box;
      }
      #${PRESETS_POPOVER_ID} .dc-pp-list {
        max-height: 288px;
        overflow-y: auto;
      }
      #${PRESETS_POPOVER_ID} .dc-pp-empty {
        padding: 14px 16px;
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif !important;
        font-size: 14px !important;
        font-weight: 500 !important;
        color: var(--color-text-lighter, #9B9B9B);
      }
      #${PRESETS_POPOVER_ID} .dc-pp-actions {
        border-top: 1px solid var(--color-highlight-100, rgba(255, 255, 255, 0.1));
      }
      #${PRESETS_POPOVER_ID} .dc-pp-row {
        position: relative;
        width: 100%;
        height: 44px;
        min-height: 44px;
        min-width: 0 !important;
        margin: 0;
        padding: 0 16px !important;
        border: 0;
        border-radius: 0;
        background: transparent;
        color: var(--color-text-dropdown, #FCFCFC) !important;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        cursor: pointer;
        text-align: left;
        transition: background-color 120ms ease;
      }
      #${PRESETS_POPOVER_ID} .dc-pp-row + .dc-pp-row::before {
        content: '';
        position: absolute;
        top: 0;
        left: 16px;
        right: 16px;
        height: 1px;
        background: var(--color-highlight-100, rgba(255, 255, 255, 0.1));
        pointer-events: none;
      }
      #${PRESETS_POPOVER_ID} .dc-pp-row:hover {
        background: var(--color-list-item-hover, #36383F);
      }
      #${PRESETS_POPOVER_ID} .dc-pp-row:focus-visible {
        outline: 2px solid var(--color-primary-bright, #7864AF);
        outline-offset: -2px;
      }
      #${PRESETS_POPOVER_ID} .dc-pp-name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif !important;
        font-size: 16px !important;
        font-weight: 600 !important;
        line-height: 1.25 !important;
        letter-spacing: normal !important;
        text-transform: none !important;
        color: var(--color-text-dropdown, #FCFCFC) !important;
      }
      #${PRESETS_POPOVER_ID} .dc-pp-action .dc-pp-name {
        font-weight: 500 !important;
        color: var(--color-text-dropdown, #FCFCFC) !important;
      }
      #${PRESETS_POPOVER_ID} .dc-pp-preset {
        height: auto;
        min-height: 54px;
        padding: 10px 16px !important;
        flex-direction: column;
        align-items: flex-start;
        justify-content: center;
        gap: 4px;
      }
      #${PRESETS_POPOVER_ID} .dc-pp-preset .dc-pp-name {
        width: 100%;
      }
      #${PRESETS_POPOVER_ID} .dc-pp-sub {
        width: 100%;
        display: flex;
        flex-wrap: nowrap;
        overflow: hidden;
        align-items: center;
        gap: 10px;
        color: var(--color-text-lighter, #9B9B9B) !important;
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif !important;
        font-size: 12px !important;
        font-weight: 500 !important;
        line-height: 1.3 !important;
        letter-spacing: normal !important;
        text-transform: none !important;
      }
      #${PRESETS_POPOVER_ID} .dc-pp-sub-item {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
        white-space: nowrap;
      }
      #${PRESETS_POPOVER_ID} .dc-pp-sub-item svg {
        width: 11px;
        height: 11px;
        flex-shrink: 0;
        opacity: 0.82;
        display: block;
      }
      #${PRESETS_MODAL_ID}.dc-native-presets {
        position: fixed;
        inset: 0;
        z-index: 2147483646;
        display: grid;
        place-items: center;
        padding: 24px;
        background: var(--color-overlay, rgba(0, 0, 0, 0.66));
        color: var(--color-text-dropdown, #FCFCFC);
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
      }
      #${PRESETS_MODAL_ID}.dc-native-presets *,
      #${PRESETS_MODAL_ID}.dc-native-presets *::before,
      #${PRESETS_MODAL_ID}.dc-native-presets *::after {
        box-sizing: border-box;
      }
      .dc-native-presets .dc-preset-dialog {
        width: min(440px, 100%);
        max-height: calc(100dvh - 48px);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        border: 1px solid var(--color-border, #36383F);
        border-radius: 8px;
        background: var(--color-modal-background, #2A2C32);
        box-shadow: 0 24px 38px 3px rgba(0, 0, 0, 0.24);
      }
      .dc-native-presets .dc-preset-dialog[data-mode="manage"] {
        width: min(580px, 100%);
      }
      .dc-native-presets .dc-preset-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        min-height: 60px;
        padding: 14px 20px;
        border-bottom: 1px solid var(--color-border, #36383F);
      }
      .dc-native-presets h2 {
        margin: 0;
        color: var(--color-text-dropdown, #FCFCFC);
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif !important;
        font-size: 18px !important;
        font-weight: 600 !important;
        line-height: 24px !important;
      }
      .dc-native-presets .dc-preset-form {
        display: flex;
        flex-direction: column;
        min-height: 0;
      }
      .dc-native-presets .dc-preset-body {
        display: grid;
        gap: 10px;
        min-height: 0;
        overflow-y: auto;
        padding: 18px 20px;
      }
      .dc-native-presets .dc-manage-body {
        gap: 18px;
      }
      .dc-native-presets label,
      .dc-native-presets .dc-pm-section-title {
        color: var(--color-text-dropdown, #FCFCFC);
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif !important;
        font-size: 13px !important;
        font-weight: 600 !important;
        line-height: 18px !important;
      }
      .dc-native-presets input,
      .dc-native-presets select {
        width: 100%;
        height: 40px;
        padding: 0 12px;
        border: 1px solid var(--color-border-dropdown, #474A52);
        border-radius: 6px;
        background: var(--color-background-input, #36383F);
        color: var(--color-text-dropdown, #FCFCFC);
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif !important;
        font-size: 14px !important;
        font-weight: 500 !important;
        outline: none;
      }
      .dc-native-presets input::placeholder {
        color: var(--color-input-placeholder, #8B909C);
      }
      .dc-native-presets option {
        background: var(--color-background-input, #36383F);
        color: var(--color-text-dropdown, #FCFCFC);
      }
      .dc-native-presets .dc-preset-summary {
        display: grid;
        grid-template-columns: 104px minmax(0, 1fr);
        align-items: center;
        gap: 8px 12px;
        max-height: min(380px, 48vh);
        overflow-y: auto;
        margin: 0;
        padding: 12px 14px;
        border: 1px solid var(--color-border, #36383F);
        border-radius: 6px;
        background: var(--color-background-subtle, #36383F);
        font-size: 13px;
        line-height: 18px;
      }
      .dc-native-presets dt {
        color: var(--color-text-lighter, #9B9B9B);
        font-weight: 500;
      }
      .dc-native-presets dd {
        margin: 0;
        color: var(--color-text-dropdown, #FCFCFC);
        font-weight: 600;
        overflow-wrap: anywhere;
      }
      .dc-native-presets .dc-preset-custom-days {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 13px;
        color: var(--color-text-dropdown, #FCFCFC);
      }
      .dc-native-presets .dc-preset-custom-days[hidden] {
        display: none;
      }
      .dc-native-presets .dc-preset-custom-days input[type="number"] {
        width: 82px;
        height: 36px;
        padding: 0 10px;
        text-align: center;
      }
      .dc-native-presets .dc-preset-summary-actions {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .dc-native-presets .dc-preset-summary-val {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        min-width: 0;
      }
      .dc-native-presets .dc-preset-add-btn {
        width: 26px;
        height: 26px;
        min-width: 26px !important;
        padding: 0 !important;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--color-primary-bright, #9E89DA) !important;
        font-size: 20px !important;
        font-weight: 600 !important;
        line-height: 1 !important;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .dc-native-presets .dc-preset-add-btn:hover {
        background: var(--color-list-item-hover, #36383F);
      }
      .dc-native-presets .dc-preset-summary-edit {
        flex: 1;
        min-width: 0 !important;
        height: 30px;
        padding: 0 8px !important;
        margin-left: -8px;
        border: 0;
        border-radius: 5px;
        background: transparent;
        color: var(--color-text-dropdown, #FCFCFC) !important;
        font-family: inherit !important;
        font-size: 13px !important;
        font-weight: 600 !important;
        text-align: left;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        transition: background-color 120ms ease;
      }
      .dc-native-presets .dc-preset-summary-edit-text {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dc-native-presets .dc-preset-summary-edit-caret {
        color: var(--color-text-lighter, #9B9B9B);
        flex-shrink: 0;
      }
      .dc-native-presets .dc-preset-summary-edit:hover,
      .dc-native-presets .dc-preset-summary-edit.is-open {
        background: var(--color-list-item-dark-hover, #474A52);
      }
      .dc-native-presets .dc-preset-summary-rm {
        width: 28px;
        height: 28px;
        min-width: 28px !important;
        padding: 0 6px !important;
        border: 0;
        border-radius: 5px;
        background: transparent;
        color: var(--color-text-lighter, #9B9B9B) !important;
        font-size: 13px !important;
        line-height: 1 !important;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .dc-native-presets .dc-preset-summary-rm:hover {
        background: var(--color-list-item-dark-hover, #474A52);
        color: var(--color-red, #FF4C5C) !important;
      }
      .dc-native-presets .dc-preset-summary-rm:focus-visible {
        outline: 2px solid var(--color-primary-bright, #7864AF);
        outline-offset: -1px;
      }
      .dc-preset-field-dropdown {
        position: fixed;
        z-index: 2147483647;
        border: 1px solid var(--color-border-dropdown, #474A52);
        border-radius: 8px;
        background: var(--color-modal-background, #2A2C32);
        box-shadow: 0 20px 36px rgba(0, 0, 0, 0.45);
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif;
        color: var(--color-text-dropdown, #FCFCFC);
        overflow: hidden;
        box-sizing: border-box;
      }
      .dc-preset-field-dropdown *,
      .dc-preset-field-dropdown *::before,
      .dc-preset-field-dropdown *::after {
        box-sizing: border-box;
      }
      .dc-pfd-menu {
        display: flex;
        flex-direction: column;
        max-height: 260px;
        overflow-y: auto;
        padding: 4px 0;
      }
      .dc-pfd-item {
        width: 100%;
        min-height: 36px;
        padding: 7px 14px;
        border: 0;
        background: transparent;
        color: var(--color-text-dropdown, #FCFCFC) !important;
        font-family: inherit !important;
        font-size: 13px !important;
        font-weight: 500 !important;
        text-align: left;
        cursor: pointer;
      }
      .dc-pfd-item:hover {
        background: var(--color-list-item-hover, #36383F);
      }
      .dc-pfd-item.is-selected {
        background: var(--color-button-ui, #4E3C81);
        font-weight: 600 !important;
      }
      .dc-pfd-custom-days {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 8px 12px;
        border-top: 1px solid var(--color-highlight-100, rgba(255, 255, 255, 0.1));
        font-size: 12px;
      }
      .dc-pfd-custom-days input {
        width: 64px;
        height: 30px;
        padding: 0 8px;
        border: 1px solid var(--color-border-dropdown, #474A52);
        border-radius: 5px;
        background: var(--color-background-input, #36383F);
        color: var(--color-text-dropdown, #FCFCFC);
        font-size: 13px;
        text-align: center;
      }
      .dc-pfd-apply-sm {
        margin-left: auto;
        height: 30px;
        padding: 0 12px !important;
        border: 0;
        border-radius: 5px;
        background: var(--color-button-ui, #4E3C81);
        color: #FCFCFC !important;
        font-family: inherit !important;
        font-size: 12px !important;
        font-weight: 600 !important;
        cursor: pointer;
      }
      .dc-pfd-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 8px 12px;
        border-bottom: 1px solid var(--color-highlight-100, rgba(255, 255, 255, 0.1));
      }
      .dc-pfd-search-wrap {
        display: flex;
        width: 100%;
        padding: 10px 10px 6px;
        box-sizing: border-box !important;
      }
      .dc-pfd-search {
        flex: 1 1 auto;
        display: block !important;
        width: 100% !important;
        max-width: 100% !important;
        min-width: 0 !important;
        height: 34px !important;
        margin: 0 !important;
        padding: 0 10px !important;
        box-sizing: border-box !important;
        border: 1px solid var(--color-border-dropdown, #474A52);
        border-radius: 6px;
        background: var(--color-background-input, #36383F);
        color: var(--color-text-dropdown, #FCFCFC);
        font-family: inherit;
        font-size: 13px;
        outline: none;
      }
      .dc-pfd-search:focus {
        border-color: var(--color-primary-bright, #7864AF);
      }
      .dc-pfd-checks {
        display: flex;
        flex-direction: column;
        max-height: 240px;
        overflow-y: auto;
        padding: 4px 0;
      }
      .dc-pfd-check {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        min-height: 36px;
        padding: 6px 14px;
        font-size: 13px;
        font-weight: 500;
        color: var(--color-text-dropdown, #FCFCFC);
        cursor: pointer;
        user-select: none;
      }
      .dc-pfd-check:hover {
        background: var(--color-list-item-hover, #36383F);
      }
      .dc-pfd-check input {
        width: 16px;
        height: 16px;
        accent-color: var(--color-button-ui-inverted, #624BA1);
        flex-shrink: 0;
      }
      .dc-pfd-attempt {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 12px;
      }
      .dc-preset-field-dropdown .dc-preset-link-btn {
        height: 28px;
        min-height: 28px;
        padding: 0 8px !important;
        border: 0;
        border-radius: 5px;
        background: transparent;
        color: var(--color-primary-bright, #9E8CF2) !important;
        font-family: inherit !important;
        font-size: 12px !important;
        font-weight: 600 !important;
        line-height: 1 !important;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: background-color 120ms ease;
      }
      .dc-preset-field-dropdown .dc-preset-link-btn:hover {
        background: var(--color-list-item-hover, #36383F);
      }
      .dc-preset-field-dropdown .dc-preset-ie-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .dc-preset-field-dropdown .dc-preset-ie-chip {
        height: 28px;
        padding: 0 10px !important;
        border: 1px solid var(--color-border-dropdown, #474A52);
        border-radius: 6px;
        background: var(--color-background-input, #36383F);
        color: var(--color-text-dropdown, #FCFCFC) !important;
        font-family: inherit !important;
        font-size: 12px !important;
        font-weight: 600 !important;
        cursor: pointer;
        transition: background-color 120ms ease, border-color 120ms ease;
      }
      .dc-preset-field-dropdown .dc-preset-ie-chip:hover {
        background: var(--color-list-item-dark-hover, #474A52);
      }
      .dc-preset-field-dropdown .dc-preset-ie-chip.is-active {
        background: var(--color-button-ui, #4E3C81);
        border-color: var(--color-primary-bright, #7864AF);
        color: #FCFCFC !important;
      }
      .dc-preset-field-dropdown .dc-preset-custom-days {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .dc-preset-field-dropdown .dc-preset-custom-days input[type="number"],
      .dc-preset-field-dropdown .dc-preset-custom-days select {
        height: 32px;
        padding: 0 10px;
        box-sizing: border-box;
        border: 1px solid var(--color-border-dropdown, #474A52);
        border-radius: 6px;
        background: var(--color-background-input, #36383F);
        color: var(--color-text-dropdown, #FCFCFC);
        font-family: inherit;
        font-size: 13px;
        outline: none;
      }
      .dc-preset-field-dropdown .dc-preset-custom-days input[type="number"] {
        width: 78px;
        text-align: center;
      }
      .dc-preset-field-dropdown .dc-preset-error {
        margin: 0;
        color: var(--color-red, #FF4C5C);
        font-size: 12px;
        line-height: 16px;
      }
      .dc-preset-field-dropdown .dc-preset-error:empty {
        display: none;
      }
      .dc-pfd-empty {
        padding: 14px;
        font-size: 13px;
        color: var(--color-text-lighter, #9B9B9B);
      }
      .dc-native-presets .dc-preset-hint {
        margin: 0;
        color: var(--color-text-lighter, #9B9B9B);
        font-size: 13px;
        line-height: 18px;
      }
      .dc-native-presets .dc-preset-error {
        margin: 0;
        color: var(--color-red, #FF4C5C);
        font-size: 13px;
        font-weight: 500;
      }
      .dc-native-presets .dc-preset-error:empty {
        display: none;
      }
      .dc-native-presets .dc-preset-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 14px 20px;
        border-top: 1px solid var(--color-border, #36383F);
      }
      .dc-native-presets button {
        height: 40px;
        min-height: 40px;
        min-width: 0 !important;
        padding: 0 20px !important;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--color-text-dropdown, #FCFCFC) !important;
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif !important;
        font-size: 15px !important;
        font-weight: 600 !important;
        line-height: 1 !important;
        letter-spacing: normal !important;
        text-transform: none !important;
        cursor: pointer;
        transition: background-color 140ms ease;
      }
      .dc-native-presets .dc-preset-secondary {
        background: var(--color-background-subtle, #36383F);
      }
      .dc-native-presets .dc-preset-secondary:hover {
        background: var(--color-list-item-dark-hover, #474A52);
      }
      .dc-native-presets .dc-preset-primary {
        background: var(--color-button-ui, #4E3C81);
        color: var(--color-primary-button-text, #FCFCFC) !important;
      }
      .dc-native-presets .dc-preset-primary:hover {
        background: var(--color-primary-hover, #5A469B);
      }
      .dc-native-presets .dc-preset-sm {
        height: 34px;
        min-height: 34px;
        padding: 0 14px !important;
        font-size: 13px !important;
      }
      .dc-native-presets .dc-preset-close {
        width: 34px;
        height: 34px;
        min-height: 34px;
        padding: 0 !important;
        border-radius: 6px;
        color: var(--color-text-lighter, #9B9B9B) !important;
        display: inline-grid;
        place-items: center;
      }
      .dc-native-presets .dc-preset-close:hover {
        background: var(--color-list-item-hover, #36383F);
        color: var(--color-text-dropdown, #FCFCFC) !important;
      }
      .dc-native-presets .dc-preset-icon-btn {
        width: 34px;
        height: 34px;
        min-height: 34px;
        padding: 0 !important;
        border-radius: 6px;
        color: var(--color-text-dropdown, #FCFCFC) !important;
        display: inline-grid;
        place-items: center;
      }
      .dc-native-presets .dc-preset-icon-btn svg {
        width: 15px;
        height: 15px;
        display: block;
      }
      .dc-native-presets .dc-preset-icon-btn.is-muted {
        color: var(--color-text-lighter, #9B9B9B) !important;
        opacity: 0.7;
      }
      .dc-native-presets .dc-preset-icon-btn:hover {
        background: var(--color-list-item-hover, #36383F);
        color: var(--color-text-dropdown, #FCFCFC) !important;
        opacity: 1;
      }
      .dc-native-presets .dc-preset-summary-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .dc-native-presets .dc-preset-link-btn {
        height: 28px;
        min-height: 28px;
        padding: 0 8px !important;
        font-size: 12px !important;
        color: var(--color-primary-bright, #9E8CF2) !important;
      }
      .dc-native-presets .dc-preset-link-btn:hover {
        background: var(--color-list-item-hover, #36383F);
      }
      .dc-native-presets :is(button, input, select):focus-visible {
        outline: 2px solid var(--color-primary-bright, #7864AF);
        outline-offset: 2px;
      }
      .dc-native-presets button:disabled {
        opacity: 0.5;
        cursor: default;
        pointer-events: none;
      }
      .dc-native-presets .dc-pm-section {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .dc-native-presets .dc-pm-list {
        display: flex;
        flex-direction: column;
      }
      .dc-native-presets .dc-pm-item {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        padding: 12px 4px;
        border: 0;
        border-bottom: 1px solid var(--color-border, #36383F);
        border-radius: 0;
        background: transparent;
        user-select: none;
        transition: opacity 120ms ease;
      }
      .dc-native-presets .dc-pm-item.is-hidden-in-menu .dc-pm-item-info {
        opacity: 0.5;
      }
      .dc-native-presets .dc-pm-item.is-dragging {
        opacity: 0.4;
      }
      .dc-native-presets .dc-pm-item.is-drop-before::before {
        content: '';
        position: absolute;
        top: -1px;
        left: 0;
        right: 0;
        height: 2px;
        background: var(--color-primary-bright, #7864AF);
        border-radius: 2px;
        pointer-events: none;
      }
      .dc-native-presets .dc-pm-item.is-drop-after::after {
        content: '';
        position: absolute;
        bottom: -1px;
        left: 0;
        right: 0;
        height: 2px;
        background: var(--color-primary-bright, #7864AF);
        border-radius: 2px;
        pointer-events: none;
      }
      .dc-native-presets .dc-pm-item:last-child {
        border-bottom: 0;
      }
      .dc-native-presets .dc-pm-item-info {
        flex: 1;
        min-width: 0;
        cursor: grab;
      }
      .dc-native-presets .dc-pm-item-info:active {
        cursor: grabbing;
      }
      .dc-native-presets .dc-pm-item-name {
        color: var(--color-text-dropdown, #FCFCFC);
        font-size: 15px;
        font-weight: 600;
        overflow-wrap: anywhere;
      }
      .dc-native-presets .dc-pm-item-meta {
        margin-top: 3px;
        color: var(--color-text-lighter, #9B9B9B);
        font-size: 12px;
        line-height: 18px;
      }
      .dc-native-presets .dc-pm-item-actions {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
      }
      .dc-native-presets .dc-pm-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .dc-native-presets .dc-pm-chip {
        height: 34px;
        min-height: 34px;
        padding: 0 12px !important;
        border-radius: 6px;
        background: var(--color-background-subtle, #36383F);
        color: var(--color-text-dropdown, #FCFCFC) !important;
        font-size: 13px !important;
        font-weight: 600 !important;
      }
      .dc-native-presets .dc-pm-chip:hover {
        background: var(--color-list-item-dark-hover, #474A52);
      }
      #${STAGE_PILL_ID},
      #${LAST_ATTEMPT_PILL_ID} {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        height: var(--dc-chip-h, 36px);
        margin-top: var(--dc-chip-mt, 0px);
        margin-bottom: var(--dc-chip-mb, 0px);
        margin-right: var(--dc-chip-mr, 5px);
        padding: 0 var(--dc-chip-pr, 16px) 0 var(--dc-chip-pl, 16px);
        border: 0;
        border-radius: var(--dc-chip-radius, 4px);
        background: var(--color-primary-active, #362D75);
        color: var(--color-primary-button-text, #FCFCFC);
        white-space: nowrap;
        vertical-align: middle;
        box-sizing: border-box;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
        transition: background-color 140ms ease;
      }
      #${STAGE_PILL_ID}:hover,
      #${LAST_ATTEMPT_PILL_ID}:hover {
        background: var(--color-primary, #453888);
      }
      #${STAGE_PILL_ID} > .dc-stage-pill-main,
      #${LAST_ATTEMPT_PILL_ID} > .dc-stage-pill-main {
        height: 100%;
        min-width: 0;
        margin: 0;
        padding: 0;
        border: 0;
        background: transparent !important;
        color: inherit !important;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
      }
      #${STAGE_PILL_ID} .dc-stage-pill-main,
      #${STAGE_PILL_ID} .dc-stage-pill-label,
      #${LAST_ATTEMPT_PILL_ID} .dc-stage-pill-main,
      #${LAST_ATTEMPT_PILL_ID} .dc-stage-pill-label {
        font-family: var(--dc-chip-ff, Montserrat, Roboto, 'Helvetica Neue', sans-serif) !important;
        font-size: var(--dc-chip-fs, 14px) !important;
        font-weight: var(--dc-chip-fw, 600) !important;
        letter-spacing: var(--dc-chip-ls, normal) !important;
        line-height: 1 !important;
        text-transform: none !important;
      }
      #${STAGE_PILL_ID} > .dc-stage-pill-main:focus-visible,
      #${LAST_ATTEMPT_PILL_ID} > .dc-stage-pill-main:focus-visible {
        outline: 2px solid #c4b5fd;
        outline-offset: 2px;
        border-radius: 2px;
      }
      #${STAGE_PILL_ID} > .dc-stage-pill-clear,
      #${LAST_ATTEMPT_PILL_ID} > .dc-stage-pill-clear {
        width: var(--dc-chip-ico, 16px);
        height: var(--dc-chip-ico, 16px);
        min-width: 0;
        margin: 0;
        padding: 0;
        border: 0;
        background: transparent !important;
        color: var(--color-primary-button-text, #FCFCFC) !important;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: 0 0 var(--dc-chip-ico, 16px);
        transition: opacity 120ms ease;
      }
      #${STAGE_PILL_ID} > .dc-stage-pill-clear svg,
      #${LAST_ATTEMPT_PILL_ID} > .dc-stage-pill-clear svg {
        display: block;
        width: 100%;
        height: 100%;
      }
      #${STAGE_PILL_ID} > .dc-stage-pill-clear:hover,
      #${LAST_ATTEMPT_PILL_ID} > .dc-stage-pill-clear:hover {
        opacity: 0.88;
      }
      #${STAGE_PILL_ID} > .dc-stage-pill-clear:focus-visible,
      #${LAST_ATTEMPT_PILL_ID} > .dc-stage-pill-clear:focus-visible {
        outline: 2px solid #c4b5fd;
        outline-offset: 2px;
        border-radius: 999px;
      }
      #${STAGE_POPOVER_ID} {
        position: fixed;
        z-index: 2147483645;
        width: 330px;
        border: 0;
        border-radius: 8px;
        background-color: var(--color-modal-background, #2A2C32);
        box-shadow: 0 24px 38px 3px rgba(0, 0, 0, 0.14);
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif;
        color: var(--color-text-dropdown, #FCFCFC);
        box-sizing: border-box;
        overflow: hidden;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
      }
      #${STAGE_POPOVER_ID} *, #${STAGE_POPOVER_ID} *::before, #${STAGE_POPOVER_ID} *::after {
        box-sizing: border-box;
      }
      #${STAGE_POPOVER_ID} .dc-sp-content {
        display: flex;
        flex-direction: column;
      }
      #${STAGE_POPOVER_ID} .dc-sp-list {
        overflow: hidden;
        max-height: none;
      }
      @media (max-height: 590px) {
        #${STAGE_POPOVER_ID} .dc-sp-list {
          max-height: calc(100vh - var(--dc-sp-top, 120px) - 110px);
          overflow-y: auto;
        }
      }
      #${STAGE_POPOVER_ID} .dc-sp-row {
        position: relative;
        width: 100%;
        height: clamp(36px, calc((100vh - var(--dc-sp-top, 120px) - 72px) / 11), 48px);
        min-height: 0;
        margin: 0;
        padding: 0 16px;
        border: 0;
        border-radius: 0;
        background: transparent;
        color: var(--color-text-dropdown, #FCFCFC) !important;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        cursor: pointer;
        text-align: left;
        transition: background-color 120ms ease;
      }
      #${STAGE_POPOVER_ID} .dc-sp-row + .dc-sp-row::before,
      #${STAGE_POPOVER_ID} .dc-sp-list > .dc-sp-row:first-child::before {
        content: '';
        position: absolute;
        top: 0;
        left: 16px;
        right: 16px;
        height: 1px;
        background: var(--color-highlight-100, rgba(255, 255, 255, 0.1));
        pointer-events: none;
      }
      #${STAGE_POPOVER_ID} .dc-sp-row:hover {
        background: var(--color-list-item-hover, #36383F);
      }
      #${STAGE_POPOVER_ID} .dc-sp-row:focus-visible {
        outline: 2px solid var(--color-primary-bright, #7864AF);
        outline-offset: -2px;
      }
      #${STAGE_POPOVER_ID} .dc-sp-name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif !important;
        font-size: 16px !important;
        font-weight: 600 !important;
        line-height: 1.25 !important;
        letter-spacing: normal !important;
        text-transform: none !important;
        color: var(--color-text-dropdown, #FCFCFC) !important;
      }
      #${STAGE_POPOVER_ID} .dc-sp-checkbox {
        width: 20px;
        height: 20px;
        border: 0;
        background: transparent;
        color: var(--color-border-dropdown, #474A52);
        display: inline-grid;
        place-items: center;
        flex: 0 0 20px;
        transition: color 120ms ease;
      }
      #${STAGE_POPOVER_ID} .dc-sp-checkbox svg {
        display: block;
        width: 20px;
        height: 20px;
      }
      #${STAGE_POPOVER_ID} .dc-sp-checkbox.checked {
        color: var(--dc-theme-primary-default, var(--color-button-ui-inverted, #624BA1));
      }
      #${STAGE_POPOVER_ID} .dc-sp-checkbox.checked svg {
        background: linear-gradient(
          var(--color-primary-button-text, #FCFCFC),
          var(--color-primary-button-text, #FCFCFC)
        ) center / 13px 13px no-repeat;
      }
      #${STAGE_POPOVER_ID} .dc-sp-footer {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 14px 16px;
        border-top: 1px solid var(--color-highlight-100, rgba(255, 255, 255, 0.1));
        background: transparent;
      }
      #${STAGE_POPOVER_ID} .dc-sp-btn {
        height: 40px;
        min-height: 40px;
        min-width: 0 !important;
        padding: 0 20px !important;
        border: 0;
        border-radius: 6px;
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif !important;
        font-size: 16px !important;
        font-weight: 600 !important;
        line-height: 1 !important;
        letter-spacing: normal !important;
        text-transform: none !important;
        cursor: pointer;
        transition: background-color 140ms ease;
      }
      #${STAGE_POPOVER_ID} .dc-sp-btn--basic {
        background: var(--color-background-subtle, #36383F);
        color: var(--color-text-dropdown, #FCFCFC) !important;
      }
      #${STAGE_POPOVER_ID} .dc-sp-btn--basic:hover {
        background: var(--color-list-item-dark-hover, #474A52);
      }
      #${STAGE_POPOVER_ID} .dc-sp-btn--filled {
        background: var(--color-button-ui, #4E3C81);
        color: var(--color-primary-button-text, #FCFCFC) !important;
      }
      #${STAGE_POPOVER_ID} .dc-sp-btn--filled:hover {
        background: var(--color-primary-hover, #5A469B);
      }
      #${STAGE_POPOVER_ID} .dc-sp-btn:focus-visible {
        outline: 2px solid var(--color-primary-bright, #7864AF);
        outline-offset: 2px;
      }
      #${ADD_FILTER_STAGE_ITEM_ID},
      #${ADD_FILTER_ATTEMPT_ITEM_ID} {
        position: relative;
        width: 100%;
        height: 48px;
        padding: 0 16px;
        border: 0;
        background: transparent;
        color: var(--color-text-dropdown, #FCFCFC) !important;
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif !important;
        font-size: 14px !important;
        font-weight: 600 !important;
        line-height: 1.25 !important;
        letter-spacing: normal !important;
        text-transform: none !important;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        cursor: pointer;
        text-align: left;
        box-sizing: border-box;
        transition: background-color 120ms ease;
      }
      #${ADD_FILTER_STAGE_ITEM_ID}::before,
      #${ADD_FILTER_ATTEMPT_ITEM_ID}::before {
        content: '';
        position: absolute;
        top: 0;
        left: 16px;
        right: 16px;
        height: 1px;
        background: var(--color-highlight-100, rgba(255, 255, 255, 0.1));
        pointer-events: none;
      }
      #${ADD_FILTER_STAGE_ITEM_ID}:hover,
      #${ADD_FILTER_ATTEMPT_ITEM_ID}:hover {
        background: var(--color-list-item-hover, #36383F);
      }
      #${ADD_FILTER_STAGE_ITEM_ID}:focus-visible,
      #${ADD_FILTER_ATTEMPT_ITEM_ID}:focus-visible {
        outline: 2px solid var(--color-primary-bright, #7864AF);
        outline-offset: -2px;
      }
      #${LAST_ATTEMPT_POPOVER_ID} {
        position: fixed;
        z-index: 2147483645;
        width: 300px;
        border: 0;
        border-radius: 8px;
        background-color: var(--color-modal-background, #2A2C32);
        box-shadow: 0 24px 38px 3px rgba(0, 0, 0, 0.14);
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif;
        color: var(--color-text-dropdown, #FCFCFC);
        box-sizing: border-box;
        overflow: hidden;
        -webkit-font-smoothing: antialiased;
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-stage-pop-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 14px 16px 10px;
        font-size: 15px;
        font-weight: 600;
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-stage-pop-x {
        width: 28px;
        height: 28px;
        min-width: 0 !important;
        padding: 0 !important;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--color-text-lighter, #9B9B9B) !important;
        cursor: pointer;
        font-size: 14px !important;
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-stage-pop-x:hover {
        background: var(--color-list-item-hover, #36383F);
        color: var(--color-text-dropdown, #FCFCFC) !important;
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-attempt-pop-body {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 6px 16px 14px;
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-attempt-modes {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 6px;
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-attempt-mode-btn,
      #${LAST_ATTEMPT_POPOVER_ID} .dc-attempt-chip {
        height: 32px;
        min-width: 0 !important;
        padding: 0 8px !important;
        border: 1px solid var(--color-border-dropdown, #474A52);
        border-radius: 6px;
        background: var(--color-background-subtle, #36383F);
        color: var(--color-text-dropdown, #FCFCFC) !important;
        font-family: inherit !important;
        font-size: 12px !important;
        font-weight: 600 !important;
        cursor: pointer;
        transition: background-color 120ms ease, border-color 120ms ease;
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-attempt-mode-btn.is-active,
      #${LAST_ATTEMPT_POPOVER_ID} .dc-attempt-chip.is-active {
        background: var(--color-button-ui, #4E3C81);
        border-color: var(--color-primary-bright, #7864AF);
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-attempt-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-attempt-chips[hidden],
      #${LAST_ATTEMPT_POPOVER_ID} .dc-attempt-custom[hidden],
      #${LAST_ATTEMPT_POPOVER_ID} .dc-attempt-check[hidden],
      #${LAST_ATTEMPT_POPOVER_ID} .dc-attempt-hint[hidden] {
        display: none;
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-attempt-custom {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-attempt-custom input,
      #${LAST_ATTEMPT_POPOVER_ID} .dc-attempt-custom select {
        height: 36px;
        padding: 0 10px;
        border: 1px solid var(--color-border-dropdown, #474A52);
        border-radius: 6px;
        background: var(--color-background-input, #36383F);
        color: var(--color-text-dropdown, #FCFCFC);
        font-family: inherit;
        font-size: 14px;
        box-sizing: border-box;
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-attempt-custom input {
        width: 90px;
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-attempt-custom select {
        flex: 1;
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-attempt-check {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 13px;
        cursor: pointer;
        user-select: none;
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-attempt-check input {
        accent-color: var(--color-button-ui-inverted, #624BA1);
        width: 16px;
        height: 16px;
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-attempt-hint,
      .dc-preset-field-dropdown .dc-attempt-hint {
        font-size: 12px;
        color: var(--color-text-lighter, #9B9B9B);
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-stage-pop-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 12px 16px;
        border-top: 1px solid var(--color-highlight-100, rgba(255, 255, 255, 0.1));
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-stage-pop-sec,
      #${LAST_ATTEMPT_POPOVER_ID} .dc-stage-pop-pri {
        height: 36px;
        min-width: 0 !important;
        padding: 0 18px !important;
        border: 0;
        border-radius: 6px;
        font-family: inherit !important;
        font-size: 14px !important;
        font-weight: 600 !important;
        cursor: pointer;
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-stage-pop-sec {
        background: var(--color-background-subtle, #36383F);
        color: var(--color-text-dropdown, #FCFCFC) !important;
      }
      #${LAST_ATTEMPT_POPOVER_ID} .dc-stage-pop-pri {
        background: var(--color-button-ui, #4E3C81);
        color: var(--color-primary-button-text, #FCFCFC) !important;
      }
      #${EXPORT_GROUP_ID} {
        display: inline-flex;
        align-items: center;
        height: 36px;
        margin-right: 8px;
        border-radius: 4px;
        border: 0;
        background: transparent;
        overflow: hidden;
        transition: background-color 140ms ease;
      }
      #${EXPORT_GROUP_ID}:hover {
        background: var(--color-background-surface, #2A2C32);
      }
      #${EXPORT_GROUP_ID} > button {
        height: 36px;
        min-width: 0 !important;
        margin: 0;
        border: 0;
        border-radius: 0 !important;
        background: transparent;
        color: var(--color-text, #ffffff) !important;
        font-family: Montserrat, Roboto, 'Helvetica Neue', sans-serif !important;
        font-size: 16px !important;
        font-weight: 600 !important;
        letter-spacing: normal !important;
        line-height: 1 !important;
        text-transform: none !important;
        cursor: pointer;
        white-space: nowrap;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
        transition: background-color 140ms ease, border-color 140ms ease;
      }
      #${EXPORT_GROUP_ID} > button:hover {
        background: var(--color-list-item-hover, #36383F);
      }
      #${EXPORT_GROUP_ID} > button:focus-visible {
        outline: 2px solid var(--color-primary-bright, #7864AF);
        outline-offset: -2px;
      }
      #${EXPORT_BTN_ID} {
        padding: 0 10px 0 12px !important;
      }
      #${EXPORT_GROUP_ID} > .dc-export-drop-btn {
        padding: 0 8px !important;
        border-left: 1px solid transparent;
      }
      #${EXPORT_GROUP_ID}:hover > .dc-export-drop-btn {
        border-left-color: var(--color-surface-border, #36383F);
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function ensurePresetsButton(anchorParent, insertBeforeNode) {
    const view = getCurrentViewType();
    const isSupported = view === 'leads' || view === 'appointments';
    let btn = document.getElementById(PRESETS_BTN_ID);
    if (!featureFlags.enableFilterPresets || !isSupported) {
      if (btn) btn.remove();
      closePresetsPopover();
      return;
    }

    if (btn && btn.dataset.dcBridgeInstance === BRIDGE_INSTANCE_ID && btn.parentElement === anchorParent) {
      updatePresetsButtonLabel();
      return;
    }
    if (btn) btn.remove();

    ensureButtonStyles();
    btn = document.createElement('button');
    btn.id = PRESETS_BTN_ID;
    btn.type = 'button';
    btn.setAttribute('aria-haspopup', 'menu');
    btn.setAttribute('aria-expanded', 'false');
    btn.dataset.dcBridgeVersion = BRIDGE_VERSION;
    btn.dataset.dcBridgeInstance = BRIDGE_INSTANCE_ID;
    btn.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      e.preventDefault();
      e.stopPropagation();
      openPresetsPopover(btn);
    });

    anchorParent.insertBefore(btn, insertBeforeNode);
    updatePresetsButtonLabel();
  }

  let stageExclusionsInFlightByView = { leads: false, appointments: false };
  let stageExclusionsClearedByView = { leads: true, appointments: true };

  function reconcileStageFilterOnLeads() {
    if (getCurrentViewType() !== 'leads') return;
    syncStageFilterPill();
    syncLastAttemptFilterPill();
    if (!featureFlags.enableStageFilter) {
      if (!stageExclusionsClearedByView.leads && !stageExclusionsInFlightByView.leads) {
        stageExclusionsInFlightByView.leads = true;
        chrome.runtime
          .sendMessage({
            type: 'DC_SET_STAGE_EXCLUSIONS',
            viewType: 'leads',
            excludedStages: [],
            lastAttemptFilter: null,
            refresh: false
          })
          .then((res) => {
            if (res?.ok) stageExclusionsClearedByView.leads = true;
          })
          .catch(() => {})
          .finally(() => {
            stageExclusionsInFlightByView.leads = false;
          });
      }
      return;
    }
    stageExclusionsClearedByView.leads = false;
    if (!stageExclusionsSyncedByView.leads && !stageExclusionsInFlightByView.leads) {
      stageExclusionsInFlightByView.leads = true;
      const currentExcluded = getActiveExcludedStages('leads');
      const currentAttempt = normalizeLastAttemptFilter(activeLastAttemptFilter);
      const shouldRefresh = currentExcluded.length > 0 || Boolean(currentAttempt);
      applyStageExclusionsToPage(currentExcluded, {
        refresh: shouldRefresh,
        silent: true,
        lastAttemptFilter: currentAttempt
      })
        .then((ok) => {
          if (ok) stageExclusionsSyncedByView.leads = true;
        })
        .finally(() => {
          stageExclusionsInFlightByView.leads = false;
        });
    }
  }

  function isStagePillReady() {
    if (!featureFlags.enableStageFilter || getCurrentViewType() !== 'leads') {
      return true;
    }
    const stageOk =
      countActiveStageExclusions(getActiveExcludedStages('leads')) === 0 ||
      Boolean(document.getElementById(STAGE_PILL_ID)?.isConnected);
    const attemptOk =
      !normalizeLastAttemptFilter(activeLastAttemptFilter) ||
      Boolean(document.getElementById(LAST_ATTEMPT_PILL_ID)?.isConnected);
    return stageOk && attemptOk;
  }

  function ensureExportButton() {
    if (!hasValidRuntime()) return false;
    const existingGroup = document.getElementById(EXPORT_GROUP_ID);

    if (!featureFlags.enableExport) {
      if (existingGroup) existingGroup.remove();
      const exportModal = document.getElementById(EXPORT_MENU_ID);
      if (exportModal) exportModal.remove();
    }

    if (!featureFlags.enableExport && !featureFlags.enableFilterPresets) {
      const existingPresets = document.getElementById(PRESETS_BTN_ID);
      if (existingPresets) existingPresets.remove();
      closePresetsPopover();
      reconcileStageFilterOnLeads();
      return isStagePillReady();
    }

    const anchor = findLeadsHeaderAnchor();
    if (!anchor || !anchor.parentElement) {
      reconcileStageFilterOnLeads();
      return false;
    }

    let group = document.getElementById(EXPORT_GROUP_ID);
    if (featureFlags.enableExport) {
      if (group && group.dataset.dcBridgeInstance !== BRIDGE_INSTANCE_ID) {
        group.remove();
        group = null;
      }
      if (!group) {
        ensureButtonStyles();

        group = document.createElement('div');
        group.id = EXPORT_GROUP_ID;
        group.dataset.dcBridgeVersion = BRIDGE_VERSION;
        group.dataset.dcBridgeInstance = BRIDGE_INSTANCE_ID;

        const btn = document.createElement('button');
        btn.id = EXPORT_BTN_ID;
        btn.type = 'button';
        btn.textContent = 'Export';

        const dropBtn = document.createElement('button');
        dropBtn.type = 'button';
        dropBtn.className = 'dc-export-drop-btn';
        dropBtn.textContent = '▾';
        dropBtn.setAttribute('aria-label', 'Configure export fields');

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
      }
    }

    const presetsInsertBefore = group && group.parentElement === anchor.parentElement ? group : anchor;
    ensurePresetsButton(anchor.parentElement, presetsInsertBefore);
    reconcileStageFilterOnLeads();
    return isStagePillReady();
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

  Promise.all([loadConfig(), loadFeatureFlags()]).then(() => {
    if (document.body && hasValidRuntime()) {
      startBoundedMountWatch();
      window.addEventListener('hashchange', startBoundedMountWatch);
      window.addEventListener('popstate', startBoundedMountWatch);
      window.navigation?.addEventListener?.('navigatesuccess', startBoundedMountWatch);
    }
  });

  if (hasValidRuntime() && chrome.storage?.onChanged?.addListener) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      const isManagedChange = areaName === 'managed';
      const isUserSettingsChange =
        (areaName === 'sync' && Boolean(changes?.dcFeatureFlags || changes?.dcSettings)) ||
        (areaName === 'local' && Boolean(changes?.dcSettings));
      if (isManagedChange || isUserSettingsChange) {
        const prevStageEnabled = featureFlags.enableStageFilter;
        loadFeatureFlags().then(() => {
          const activeView = getCurrentViewType();
          if (prevStageEnabled && !featureFlags.enableStageFilter) {
            stageExclusionsSyncedByView = { leads: false, appointments: false };
            stageExclusionsClearedByView = { leads: false, appointments: false };
            for (const targetView of ['leads', 'appointments']) {
              chrome.runtime
                .sendMessage({
                  type: 'DC_SET_STAGE_EXCLUSIONS',
                  viewType: targetView,
                  excludedStages: [],
                  lastAttemptFilter: null,
                  refresh: targetView === activeView
                })
                .then((res) => {
                  if (res?.ok) stageExclusionsClearedByView[targetView] = true;
                })
                .catch(() => {});
            }
          } else if (!prevStageEnabled && featureFlags.enableStageFilter) {
            stageExclusionsSyncedByView = { leads: false, appointments: false };
            stageExclusionsClearedByView = { leads: false, appointments: false };
          }
          startBoundedMountWatch();
        });
      }
    });
  }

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
