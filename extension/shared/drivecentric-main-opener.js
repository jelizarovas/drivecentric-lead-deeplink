/**
 * Runs in the top-frame MAIN world of a live DriveCentric tab via
 * chrome.scripting.executeScript({ target: { tabId, frameIds: [0] }, world: 'MAIN', func, args }).
 *
 * Keep every dependency inside this function because Chrome serializes its body.
 * Uses DriveCentric's native Angular service (`opener.openCarousel`) discovered via
 * `window.getAllAngularTestabilities()`.
 */
export async function executeDriveCentricRequest(request) {
  const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
  const normalizeId = (value) =>
    typeof value === 'string' && uuid.test(value.trim()) ? value.trim().toLowerCase() : '';

  const capture = request?.action === 'get-current-target';
  const open = request?.action === 'open-target';
  const listStores = request?.action === 'list-stores';
  const getStoreIdOnly = request?.action === 'get-store-id';
  const listVisibleLeads = request?.action === 'list-visible-leads';
  const collectAllLeads = request?.action === 'collect-all-leads';
  const detectActiveFields = request?.action === 'detect-active-fields';
  const exportPagesBatch = request?.action === 'export-pages-batch';
  const getPipelineFilters = request?.action === 'get-pipeline-filters';
  const applyPipelineFilters = request?.action === 'apply-pipeline-filters';
  const setStageExclusions = request?.action === 'set-stage-exclusions';
  const switchStore = request?.action === 'switch-store';
  if (
    !capture &&
    !open &&
    !listStores &&
    !getStoreIdOnly &&
    !listVisibleLeads &&
    !collectAllLeads &&
    !detectActiveFields &&
    !exportPagesBatch &&
    !getPipelineFilters &&
    !applyPipelineFilters &&
    !setStageExclusions &&
    !switchStore
  ) {
    return { status: 'invalid-request' };
  }

  const target = request.target || {};
  const customerId = capture ? '' : normalizeId(target.customerId);
  const rawStoreId = typeof target.crmStoreId === 'string' ? target.crmStoreId.trim() : '';
  const requiredStoreId = rawStoreId ? normalizeId(rawStoreId) : '';
  const modalBehavior = ['auto-close', 'stack', 'block'].includes(request.modalBehavior)
    ? request.modalBehavior
    : 'auto-close';

  if (open && !customerId) {
    return { status: 'invalid-request', detail: 'customerId must be a valid UUID' };
  }
  if (switchStore && !requiredStoreId) {
    return { status: 'invalid-request', detail: 'crmStoreId must be a valid UUID' };
  }
  // storeId is completely optional when absent/empty, but fail closed if explicitly supplied and malformed.
  if (open && rawStoreId && !requiredStoreId) {
    return { status: 'invalid-request', detail: 'crmStoreId must be a valid UUID when provided' };
  }

  const pendingKey = '__dcDeeplinkOpenCustomerPendingV1';
  let pending;

  try {
    if (
      window !== window.top ||
      location.protocol !== 'https:' ||
      !(
        location.hostname === 'core.drivecentric.io' ||
        location.hostname.endsWith('.drivecentric.io') ||
        location.hostname.endsWith('.drivecentric.com')
      )
    ) {
      return { status: 'unavailable', detail: 'Not on a live DriveCentric origin' };
    }

    if ((open || switchStore) && window[pendingKey]) return { status: 'busy' };
    if (typeof window.getAllAngularTestabilities !== 'function') {
      return { status: 'unavailable', detail: 'Angular testabilities unavailable' };
    }

    const testabilities = window.getAllAngularTestabilities();
    if (!Array.isArray(testabilities) || testabilities.length > 16) {
      return { status: 'unavailable' };
    }

    const openers = new Set();
    const stores = new Set();

    for (const testability of testabilities) {
      const records = testability?._destroyRef?.records;
      if (!records || typeof records.values !== 'function' || records.size > 4096) continue;
      for (const record of records.values()) {
        const service = record?.value;
        if (!service || typeof service !== 'object') continue;
        if (
          typeof service.openCarousel === 'function' &&
          typeof service.dialogService?.openV2 === 'function'
        ) {
          openers.add(service);
        }
        if (
          typeof service.getStoreGuid === 'function' &&
          typeof service.getCurrentStoreId === 'function'
        ) {
          stores.add(service);
        }
      }
    }

    if (openers.size !== 1 || stores.size !== 1) {
      return {
        status: 'unavailable',
        detail: `Found ${openers.size} opener(s) and ${stores.size} store service(s)`
      };
    }

    const [opener] = openers;
    const [store] = stores;

    const readStoreId = () => {
      const id = normalizeId(store.getStoreGuid());
      return id && (typeof store.getStoreId !== 'function' || normalizeId(store.getStoreId()) === id)
        ? id
        : '';
    };

    const activeStoreId = readStoreId();
    if (!activeStoreId) return { status: 'unavailable', detail: 'Could not read active store GUID' };

    if (getStoreIdOnly) {
      return { status: 'ready', activeStoreId };
    }

    if (getPipelineFilters || applyPipelineFilters || setStageExclusions) {
      let leadsDataSvc = null;
      let ngrxStore = null;
      let appointmentFiltersSvc = null;
      for (const testability of testabilities) {
        const records = testability?._destroyRef?.records;
        if (!records || typeof records.values !== 'function' || records.size > 4096) continue;
        for (const record of records.values()) {
          const svc = record?.value;
          if (!svc || typeof svc !== 'object') continue;
          if (
            !leadsDataSvc &&
            typeof svc.getData === 'function' &&
            typeof svc.smartListService?.getSmartListDetails === 'function' &&
            svc.currentSmartListService &&
            svc.store
          ) {
            leadsDataSvc = svc;
          }
          if (
            !ngrxStore &&
            typeof svc.dispatch === 'function' &&
            typeof svc.subscribe === 'function' &&
            typeof svc.select === 'function'
          ) {
            ngrxStore = svc;
          }
          if (
            !appointmentFiltersSvc &&
            'selectedFilters' in svc &&
            'dateRangeProvider' in svc &&
            typeof svc.clearFilters === 'function' &&
            typeof svc.saveFilters === 'function' &&
            typeof svc.loadSavedFilters === 'function'
          ) {
            appointmentFiltersSvc = svc;
          }
        }
      }

      const STAGE_EXCL_SYM = Symbol.for('dcLeadDeeplinkStageExclusionsV1');
      const LAST_ATTEMPT_SYM = Symbol.for('dcLeadDeeplinkLastAttemptFilterV1');
      const STAGE_PAGER_SYM = Symbol.for('dcLeadDeeplinkStagePagerV1');
      const ORIG_DETAILS_SYM = Symbol.for('dcLeadDeeplinkOrigGetSmartListDetailsV1');
      const OBS_CTOR_SYM = Symbol.for('dcLeadDeeplinkObsCtorV1');
      const EXPORT_RAW_COUNTS_SYM = Symbol.for('dcLeadDeeplinkExportRawCountsV1');
      const BYPASS_PAGER_ONCE_SYM = Symbol.for('dcLeadDeeplinkBypassPagerOnceV1');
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

      const normalizeExcludedStages = (raw) => {
        const set = new Set();
        const addIfKnown = (s) => {
          const key = typeof s === 'string' ? s.trim().toLowerCase() : '';
          if (key && KNOWN_STAGE_KEYS.has(key)) set.add(key);
        };
        if (Array.isArray(raw)) {
          for (const s of raw) addIfKnown(s);
          return Array.from(set);
        }
        if (raw && typeof raw === 'object') {
          if (Array.isArray(raw.excludedStages)) {
            for (const s of raw.excludedStages) addIfKnown(s);
          }
          if (raw.dead) set.add('dead');
          if (raw.delivered) {
            set.add('delivered');
            set.add('sold');
          }
          if (raw.snoozed) set.add('snoozed');
        }
        return Array.from(set);
      };

      const classifyLeadStage = (item) => {
        if (!item || typeof item !== 'object') return 'none';
        const raw = String(item.currentStageName || '').trim().toLowerCase();
        if (!raw || raw === 'none' || raw === 'no stage' || raw === 'undefined' || raw === 'not defined') {
          return item.isSnoozed === true ? 'snoozed' : 'none';
        }
        if (raw === 'snoozing' || raw === 'snoozed') return 'snoozed';
        return raw;
      };

      const shouldExcludeLeadItem = (item, excludedSet) => {
        if (!item || typeof item !== 'object' || !excludedSet || excludedSet.size === 0) return false;
        if (item.isSnoozed === true && excludedSet.has('snoozed')) return true;
        const stage = classifyLeadStage(item);
        return excludedSet.has(stage);
      };

      const normalizeLastAttemptFilter = (raw) => {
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

      const parseAttemptTimestamp = (raw) => {
        if (raw === null || raw === undefined || raw === '') return null;
        if (raw instanceof Date) {
          const ms = raw.getTime();
          return Number.isNaN(ms) || ms <= 0 || raw.getUTCFullYear() <= 1900 ? null : ms;
        }
        if (typeof raw === 'number' && Number.isFinite(raw)) {
          if (raw <= 0) return null;
          return raw < 1e12 ? raw * 1000 : raw;
        }
        if (typeof raw === 'string') {
          const trimmed = raw.trim();
          if (!trimmed || /^0001-01-01/i.test(trimmed)) return null;
          const d = new Date(trimmed);
          const ms = d.getTime();
          return Number.isNaN(ms) || ms <= 0 || d.getUTCFullYear() <= 1900 ? null : ms;
        }
        return null;
      };

      const shouldExcludeByLastAttempt = (item, filter, nowMs) => {
        if (!filter || !item || typeof item !== 'object') return false;
        const ts = parseAttemptTimestamp(item.latestAttempt);
        if (filter.mode === 'never') {
          return ts !== null;
        }
        if (filter.unit === 'today') {
          const d = new Date(nowMs);
          const startOfTodayMs = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
          if (filter.mode === 'older') {
            if (ts === null) return !filter.includeNever;
            return ts >= startOfTodayMs;
          }
          if (filter.mode === 'within') {
            if (ts === null) return true;
            return ts < startOfTodayMs || ts > nowMs + 60000;
          }
          return false;
        }
        const unitMs = filter.unit === 'hours' ? 3600000 : 86400000;
        const cutoffMs = nowMs - filter.amount * unitMs;
        if (filter.mode === 'older') {
          if (ts === null) return !filter.includeNever;
          return ts > cutoffMs;
        }
        if (filter.mode === 'within') {
          if (ts === null) return true;
          // Exclude bogus future timestamps (allow 60s clock skew).
          return ts < cutoffMs || ts > nowMs + 60000;
        }
        return false;
      };

      const STAGE_COUNT_PREFIX_ID = 'dc-stage-count-prefix';

      const updateStageCountPrefix = (matchedCount, exhausted) => {
        const existing = document.getElementById(STAGE_COUNT_PREFIX_ID);
        if (matchedCount === null || matchedCount === undefined) {
          if (existing) existing.remove();
          return;
        }
        const counterWrap = document.querySelector('.table-header__counter');
        if (!counterWrap) return;
        const prefixText = `${Number(matchedCount).toLocaleString()}${exhausted ? '' : '+'} / `;
        if (existing && existing.parentElement === counterWrap) {
          existing.textContent = prefixText;
          return;
        }
        if (existing) existing.remove();
        const prefixEl = document.createElement('span');
        prefixEl.id = STAGE_COUNT_PREFIX_ID;
        prefixEl.textContent = prefixText;
        counterWrap.insertBefore(prefixEl, counterWrap.firstChild);
      };

      const clampMonthsAgo = (now, months) => {
        const targetYear = now.getFullYear();
        const targetMonth = now.getMonth() - months;
        const probe = new Date(targetYear, targetMonth, 1, 0, 0, 0);
        const lastDayOfTargetMonth = new Date(probe.getFullYear(), probe.getMonth() + 1, 0).getDate();
        const day = Math.min(now.getDate(), lastDayOfTargetMonth);
        return new Date(probe.getFullYear(), probe.getMonth(), day, 0, 0, 0);
      };

      const computeRollingDateRange = (mode, { inclusiveEnd = false } = {}) => {
        if (!mode || mode === 'keep' || mode === 'clear') return null;
        const now = new Date();
        const end = inclusiveEnd
          ? new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59)
          : new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
        let start = null;
        let identifier = 'custom';
        let displayName = '';

        const daysMatch = typeof mode === 'string' && mode.match(/^rolling-days:(\d+)$/);
        const monthsMatch = typeof mode === 'string' && mode.match(/^rolling-months:(\d+)$/);

        if (daysMatch) {
          const n = Math.min(730, Math.max(1, Number(daysMatch[1])));
          // Inclusive of today: N calendar days starts at midnight (N - 1) days ago.
          start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (n - 1), 0, 0, 0);
          displayName = `Last ${n} ${n === 1 ? 'Day' : 'Days'}`;
        } else if (monthsMatch) {
          const n = Math.min(24, Math.max(1, Number(monthsMatch[1])));
          start = clampMonthsAgo(now, n);
          displayName = `Last ${n} ${n === 1 ? 'Month' : 'Months'}`;
        } else if (mode === 'today') {
          start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
          identifier = 'today';
          displayName = 'Today';
        } else if (mode === 'last-7d') {
          start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0);
          displayName = 'Last 7 Days';
        } else if (mode === 'last-30d') {
          start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 0, 0, 0);
          displayName = 'Last 30 Days';
        } else if (mode === 'last-90d') {
          start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 89, 0, 0, 0);
          displayName = 'Last 90 Days';
        } else if (mode === 'last-6m') {
          start = clampMonthsAgo(now, 6);
          displayName = 'Last 6 Months';
        } else if (mode === 'this-month') {
          start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
          identifier = 'this month';
          displayName = 'This Month';
        } else if (mode === 'last-month') {
          start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0);
          const lastMonthEnd = inclusiveEnd
            ? new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59)
            : new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
          return { start, end: lastMonthEnd, identifier: 'last month', displayName: 'Last Month' };
        } else {
          return null;
        }

        return { start, end, identifier, displayName };
      };

      const isAppointmentsReq =
        request?.viewType === 'appointments' ||
        (!leadsDataSvc && Boolean(appointmentFiltersSvc));

      if (isAppointmentsReq && !setStageExclusions) {
        if (!appointmentFiltersSvc) {
          return { status: 'unavailable', detail: 'Open Appointments to use appointment filter presets.' };
        }

        const APPT_DATE_MAP = {
          'appt-today': 'Today',
          'appt-yesterday': 'Yesterday',
          'appt-tomorrow': 'Tomorrow',
          'appt-last-week': 'Last Week',
          'appt-this-week': 'This Week',
          'appt-next-week': 'Next Week'
        };
        const VALID_APPT_DATE_TYPES = new Set([
          'Today',
          'Yesterday',
          'Tomorrow',
          'Last Week',
          'This Week',
          'Next Week',
          'Custom'
        ]);

        if (getPipelineFilters) {
          const rawItems = Array.isArray(appointmentFiltersSvc.selectedFilters?.items)
            ? appointmentFiltersSvc.selectedFilters.items
            : [];
          const appointmentItems = [];
          const activeFilters = [];
          for (const cat of rawItems) {
            const keyValue = typeof cat?.keyValue === 'string' ? cat.keyValue.trim() : '';
            if (!keyValue || !Array.isArray(cat.options)) continue;
            const selectedOpts = cat.options
              .filter((opt) => opt && opt.isSelected !== false)
              .map((opt) => ({
                displayName: typeof opt.displayName === 'string' ? opt.displayName : '',
                value: opt.value,
                isSelected: true
              }));
            if (selectedOpts.length > 0) {
              appointmentItems.push({ keyValue, options: selectedOpts });
              activeFilters.push(`appt:${keyValue}`);
            }
          }

          const drp = appointmentFiltersSvc.dateRangeProvider;
          let appointmentDate = null;
          if (drp) {
            const rawType = typeof drp.selectedDateTypeValue === 'string' ? drp.selectedDateTypeValue : 'Today';
            const startIso = drp.startDateValue ? new Date(drp.startDateValue).toISOString() : null;
            const endIso = drp.endDateValue ? new Date(drp.endDateValue).toISOString() : null;
            const formatted =
              typeof drp.getSelectedDateFormatted === 'function' ? drp.getSelectedDateFormatted() || '' : '';
            appointmentDate = {
              type: VALID_APPT_DATE_TYPES.has(rawType) ? rawType : 'Custom',
              startDate: startIso,
              endDate: endIso,
              formatted: typeof formatted === 'string' ? formatted : ''
            };
            activeFilters.push('appointmentDate');
          }

          const rawAvail = Array.isArray(appointmentFiltersSvc.availableFilters?.items)
            ? appointmentFiltersSvc.availableFilters.items
            : [];
          const availableAppointmentItems = rawAvail
            .filter((cat) => cat && typeof cat.keyValue === 'string' && Array.isArray(cat.options))
            .slice(0, 32)
            .map((cat) => ({
              keyValue: cat.keyValue,
              options: cat.options
                .slice(0, 250)
                .filter((opt) => opt && typeof opt === 'object')
                .map((opt) => ({
                  displayName: typeof opt.displayName === 'string' ? opt.displayName : '',
                  value: opt.value
                }))
            }));

          return {
            status: 'ready',
            viewType: 'appointments',
            filters: {
              appointmentItems,
              ...(appointmentDate ? { appointmentDate } : {})
            },
            activeFilters,
            availableAppointmentItems,
            excludedStages: []
          };
        }

        if (applyPipelineFilters) {
          const f = request?.filters && typeof request.filters === 'object' ? request.filters : {};
          const hasModernApptData = Array.isArray(f.appointmentItems) || Boolean(f.appointmentDate);
          const LEGACY_APPT_KEYS = [
            'appointmentType',
            'appointmentStatus',
            'appointmentConfirmationStatus',
            'sources',
            'users',
            'stores',
            'teams',
            'tags',
            'makes',
            'models',
            'years',
            'vehicleStatuses'
          ];
          const hasLegacyApptKeys = LEGACY_APPT_KEYS.some((k) => {
            const v = f[k];
            return Array.isArray(v) ? v.length > 0 : Boolean(v);
          });
          if (!hasModernApptData && hasLegacyApptKeys) {
            return {
              status: 'unavailable',
              detail: 'This appointment preset uses an older format — please re-save it from Appointments.'
            };
          }

          if (typeof appointmentFiltersSvc.filtersClient?.saveFilters !== 'function') {
            return { status: 'unavailable', detail: 'Appointments filter save API unavailable.' };
          }

          const drp = appointmentFiltersSvc.dateRangeProvider;
          const mappedRolling = APPT_DATE_MAP[request?.rollingDate];
          const dynamicRolling = computeRollingDateRange(request?.rollingDate, { inclusiveEnd: true });
          const wantsDateUpdate = Boolean(drp && request?.rollingDate !== 'clear');
          let plannedDateAction = null;
          if (wantsDateUpdate) {
            if (mappedRolling) {
              if (typeof drp.setDateSelected !== 'function') {
                return { status: 'unavailable', detail: 'Appointments date picker API unavailable.' };
              }
              plannedDateAction = () => drp.setDateSelected(mappedRolling);
            } else if (dynamicRolling) {
              if (typeof drp.setCustomDates !== 'function' || typeof drp.sendUpdateEvent !== 'function') {
                return { status: 'unavailable', detail: 'Appointments custom date API unavailable.' };
              }
              plannedDateAction = () => {
                drp.setCustomDates([dynamicRolling.start, dynamicRolling.end]);
                drp.sendUpdateEvent();
                drp.setDatePickerListVisibility?.(false);
              };
            } else if (f.appointmentDate && typeof f.appointmentDate === 'object') {
              const savedType = f.appointmentDate.type;
              if (savedType && savedType !== 'Custom' && VALID_APPT_DATE_TYPES.has(savedType)) {
                if (typeof drp.setDateSelected !== 'function') {
                  return { status: 'unavailable', detail: 'Appointments date picker API unavailable.' };
                }
                plannedDateAction = () => drp.setDateSelected(savedType);
              } else if (f.appointmentDate.startDate && f.appointmentDate.endDate) {
                const s = new Date(f.appointmentDate.startDate);
                const e = new Date(f.appointmentDate.endDate);
                if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime())) {
                  if (typeof drp.setCustomDates !== 'function' || typeof drp.sendUpdateEvent !== 'function') {
                    return { status: 'unavailable', detail: 'Appointments custom date API unavailable.' };
                  }
                  plannedDateAction = () => {
                    drp.setCustomDates([s, e]);
                    drp.sendUpdateEvent();
                    drp.setDatePickerListVisibility?.(false);
                  };
                }
              }
            }
          }

          const awaitMaybeObs = (val) => {
            if (val && typeof val.subscribe === 'function') {
              return new Promise((resolve, reject) => {
                let settled = false;
                let sub;
                sub = val.subscribe({
                  next: (v) => {
                    if (settled) return;
                    settled = true;
                    sub?.unsubscribe?.();
                    resolve(v);
                  },
                  error: (err) => {
                    if (settled) return;
                    settled = true;
                    reject(err);
                  },
                  complete: () => {
                    if (settled) return;
                    settled = true;
                    resolve(undefined);
                  }
                });
                if (settled) sub?.unsubscribe?.();
              });
            }
            return Promise.resolve(val);
          };

          const rawItems = Array.isArray(f.appointmentItems) ? f.appointmentItems : [];
          const cleanItems = rawItems
            .filter((cat) => cat && typeof cat.keyValue === 'string' && Array.isArray(cat.options))
            .map((cat) => ({
              keyValue: cat.keyValue,
              options: cat.options
                .filter((opt) => opt && typeof opt === 'object')
                .map((opt) => ({
                  displayName: typeof opt.displayName === 'string' ? opt.displayName : '',
                  value: opt.value,
                  isSelected: true,
                  totalCount: null
                }))
            }))
            .filter((cat) => cat.options.length > 0);

          const prevItems = (
            Array.isArray(appointmentFiltersSvc.selectedFilters?.items)
              ? appointmentFiltersSvc.selectedFilters.items
              : []
          )
            .filter((cat) => cat && typeof cat.keyValue === 'string' && Array.isArray(cat.options))
            .map((cat) => ({
              keyValue: cat.keyValue,
              options: cat.options
                .filter((opt) => opt && opt.isSelected !== false)
                .map((opt) => ({
                  displayName: typeof opt.displayName === 'string' ? opt.displayName : '',
                  value: opt.value,
                  isSelected: true,
                  totalCount: null
                }))
            }))
            .filter((cat) => cat.options.length > 0);

          try {
            appointmentFiltersSvc.clearFilters();
            await awaitMaybeObs(appointmentFiltersSvc.filtersClient.saveFilters(cleanItems));
            if (cleanItems.length > 0) {
              await awaitMaybeObs(appointmentFiltersSvc.loadSavedFilters());
            }
            appointmentFiltersSvc.appliedFiltersChangedSubject?.next?.();
          } catch {
            try {
              appointmentFiltersSvc.clearFilters();
              await awaitMaybeObs(appointmentFiltersSvc.filtersClient.saveFilters(prevItems));
              if (prevItems.length > 0) {
                await awaitMaybeObs(appointmentFiltersSvc.loadSavedFilters());
              }
              appointmentFiltersSvc.appliedFiltersChangedSubject?.next?.();
            } catch {
              // ignore restore error
            }
            return { status: 'failed', detail: 'Could not apply appointment filters.' };
          }

          if (plannedDateAction) {
            plannedDateAction();
          }

          return { status: 'ready', viewType: 'appointments', appliedCount: cleanItems.length };
        }
      }

      const pipelineStore = leadsDataSvc?.store || ngrxStore;

      if (setStageExclusions && !leadsDataSvc) {
        return { status: 'unavailable', detail: 'Open the Leads Smart List to use stage filters.' };
      }
      if (!pipelineStore) {
        return { status: 'unavailable', detail: 'Open Leads or Appointments to use filter presets.' };
      }

      const installStageFilterHook = (svc, excl, lastAttemptArg) => {
        if (excl !== undefined) {
          window[STAGE_EXCL_SYM] = normalizeExcludedStages(excl);
        }
        if (lastAttemptArg !== undefined) {
          window[LAST_ATTEMPT_SYM] = normalizeLastAttemptFilter(lastAttemptArg);
        }
        const excludedStages = normalizeExcludedStages(window[STAGE_EXCL_SYM]);
        const lastAttemptFilter = normalizeLastAttemptFilter(window[LAST_ATTEMPT_SYM]);
        window[STAGE_PAGER_SYM] = null;
        if (excludedStages.length === 0 && !lastAttemptFilter) {
          updateStageCountPrefix(null, true);
        }
        const sls = svc.smartListService;
        if (!sls || typeof sls.getSmartListDetails !== 'function') {
          return { excludedStages, lastAttemptFilter };
        }

        if (!sls[ORIG_DETAILS_SYM]) {
          sls[ORIG_DETAILS_SYM] = sls.getSmartListDetails;
          sls.getSmartListDetails = function (...args) {
            // Bypass pager for internal field-detection sampling so it never disturbs live scroll state.
            if (window[BYPASS_PAGER_ONCE_SYM]) {
              window[BYPASS_PAGER_ONCE_SYM] = false;
              return sls[ORIG_DETAILS_SYM].apply(this, args);
            }

            const activeExcluded = Array.isArray(window[STAGE_EXCL_SYM]) ? window[STAGE_EXCL_SYM] : [];
            const activeAttempt = normalizeLastAttemptFilter(window[LAST_ATTEMPT_SYM]);
            if (activeExcluded.length === 0 && !activeAttempt) {
              updateStageCountPrefix(null, true);
              return sls[ORIG_DETAILS_SYM].apply(this, args);
            }

            const excludedSet = new Set(activeExcluded);
            const nowMs = Date.now();
            const isItemExcluded = (item) =>
              shouldExcludeLeadItem(item, excludedSet) ||
              shouldExcludeByLastAttempt(item, activeAttempt, nowMs);
            const requestedPage = typeof args[4] === 'number' ? args[4] : 1;
            const requestedSize = typeof args[5] === 'number' && args[5] > 0 ? args[5] : 30;
            const isExportBatch = requestedSize >= 200;

            // Fast path for CSV export batches (already fetching 500/page): filter directly and record raw count.
            if (isExportBatch) {
              const obs = sls[ORIG_DETAILS_SYM].apply(this, args);
              if (!obs || typeof obs.subscribe !== 'function' || typeof obs.constructor !== 'function') {
                return obs;
              }
              sls[OBS_CTOR_SYM] = obs.constructor;
              const ObservableCtor = obs.constructor;
              return new ObservableCtor((subscriber) => {
                const sub = obs.subscribe({
                  next: (res) => {
                    if (res && Array.isArray(res.items)) {
                      const rawCounts = window[EXPORT_RAW_COUNTS_SYM];
                      if (rawCounts instanceof Map) {
                        rawCounts.set(requestedPage, res.items.length);
                      }
                      const filtered = res.items.filter((item) => !isItemExcluded(item));
                      subscriber.next({ ...res, items: filtered });
                    } else {
                      subscriber.next(res);
                    }
                  },
                  error: (err) => subscriber.error(err),
                  complete: () => subscriber.complete()
                });
                return () => {
                  if (sub && typeof sub.unsubscribe === 'function') sub.unsubscribe();
                };
              });
            }

            // Live table path: fetch 200-item server pages and backfill until we have a full scrollable page.
            const self = this;
            const fetchSize = 200;
            const targetSize = Math.max(requestedSize, 40);
            let queryKey = '';
            try {
              queryKey = JSON.stringify([args[0], args[1], args[2], args[3], activeExcluded, activeAttempt]);
            } catch {
              queryKey = String(args[1] || '') + '|' + activeExcluded.join(',') + '|' + (activeAttempt?.mode || '');
            }

            let ObservableCtor = sls[OBS_CTOR_SYM];
            if (typeof ObservableCtor !== 'function') {
              const probeObs = sls[ORIG_DETAILS_SYM].apply(self, [
                args[0],
                args[1],
                args[2],
                args[3],
                1,
                1
              ]);
              ObservableCtor = probeObs?.constructor;
              if (typeof ObservableCtor === 'function') {
                sls[OBS_CTOR_SYM] = ObservableCtor;
              }
            }
            if (typeof ObservableCtor !== 'function') {
              return sls[ORIG_DETAILS_SYM].apply(self, args);
            }

            return new ObservableCtor((subscriber) => {
              let cancelled = false;
              let emitted = false;
              const activeSubs = new Set();

              const now = Date.now();
              let pager = window[STAGE_PAGER_SYM];
              const isExpired = pager && now - pager.createdAt > 5 * 60 * 1000;
              const isFreshStart =
                !pager ||
                isExpired ||
                pager.key !== queryKey ||
                (pager.firstPage !== null && requestedPage <= pager.firstPage);

              if (isFreshStart) {
                pager = {
                  key: queryKey,
                  firstPage: requestedPage,
                  nextServerPage: 1,
                  leftover: [],
                  pages: new Map(),
                  matchedTotal: 0,
                  exhausted: false,
                  templateMeta: null,
                  createdAt: now
                };
                window[STAGE_PAGER_SYM] = pager;
              }

              // Idempotent return if the same page is requested again (e.g. retry, carousel, or 0/1 probe).
              if (pager.pages.has(requestedPage)) {
                const cachedItems = pager.pages.get(requestedPage);
                emitted = true;
                updateStageCountPrefix(pager.matchedTotal, pager.exhausted);
                const base = pager.templateMeta
                  ? { ...pager.templateMeta, items: cachedItems }
                  : { items: cachedItems };
                subscriber.next(base);
                subscriber.complete();
                return () => {
                  cancelled = true;
                };
              }

              const collected = [];
              while (pager.leftover.length > 0 && collected.length < targetSize) {
                collected.push(pager.leftover.shift());
              }

              const rollbackUnemitted = () => {
                if (!emitted && collected.length > 0 && window[STAGE_PAGER_SYM] === pager) {
                  pager.leftover.unshift(...collected);
                  collected.length = 0;
                }
              };

              const emitCollected = () => {
                if (cancelled || emitted) return;
                emitted = true;
                pager.pages.set(requestedPage, collected);
                updateStageCountPrefix(pager.matchedTotal, pager.exhausted);
                const base = pager.templateMeta
                  ? { ...pager.templateMeta, items: collected }
                  : { items: collected };
                subscriber.next(base);
                subscriber.complete();
              };

              if (collected.length >= targetSize || pager.exhausted) {
                emitCollected();
                return () => {
                  cancelled = true;
                };
              }

              let rounds = 0;
              const maxRounds = 12;

              const fetchNextServerPage = () => {
                if (cancelled || emitted) return;
                if (collected.length >= targetSize || pager.exhausted || rounds >= maxRounds) {
                  emitCollected();
                  return;
                }
                rounds += 1;
                const serverPage = pager.nextServerPage;

                const pageArgs = [...args];
                pageArgs[4] = serverPage;
                pageArgs[5] = fetchSize;

                const obs = sls[ORIG_DETAILS_SYM].apply(self, pageArgs);
                if (!obs || typeof obs.subscribe !== 'function') {
                  pager.exhausted = true;
                  emitCollected();
                  return;
                }

                let gotResponse = false;
                const sub = obs.subscribe({
                  next: (res) => {
                    if (cancelled || gotResponse) return;
                    gotResponse = true;
                    // Commit cursor advancement ONLY after a successful response.
                    pager.nextServerPage = serverPage + 1;
                    if (res && typeof res === 'object' && !Array.isArray(res)) {
                      const { items: _dropItems, ...metaOnly } = res;
                      pager.templateMeta = metaOnly;
                    }
                    const rawItems = Array.isArray(res?.items) ? res.items : [];
                    if (rawItems.length < fetchSize) {
                      pager.exhausted = true;
                    }
                    const matching = rawItems.filter((item) => !isItemExcluded(item));
                    pager.matchedTotal += matching.length;
                    for (const item of matching) {
                      if (collected.length < targetSize) {
                        collected.push(item);
                      } else {
                        pager.leftover.push(item);
                      }
                    }
                    fetchNextServerPage();
                  },
                  error: (err) => {
                    if (cancelled) return;
                    // On rate-limit/server error after already collecting rows, emit what we have without losing cursor.
                    if (collected.length > 0 && (err?.status === 429 || err?.status === 503)) {
                      emitCollected();
                      return;
                    }
                    rollbackUnemitted();
                    subscriber.error(err);
                  },
                  complete: () => {
                    if (!cancelled && !gotResponse) {
                      pager.exhausted = true;
                      emitCollected();
                    }
                  }
                });
                if (sub) activeSubs.add(sub);
              };

              fetchNextServerPage();

              return () => {
                cancelled = true;
                rollbackUnemitted();
                for (const s of activeSubs) {
                  if (s && typeof s.unsubscribe === 'function') s.unsubscribe();
                }
                activeSubs.clear();
              };
            });
          };
        }
        return { excludedStages, lastAttemptFilter };
      };

      const formatLocalIsoOffset = (date) => {
        const pad = (n) => String(n).padStart(2, '0');
        const offsetMin = -date.getTimezoneOffset();
        const sign = offsetMin >= 0 ? '+' : '-';
        const absMin = Math.abs(offsetMin);
        const oh = pad(Math.floor(absMin / 60));
        const om = pad(absMin % 60);
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}${sign}${oh}:${om}`;
      };

      const buildRollingDateFilter = (mode) => {
        if (!mode || mode === 'keep') return null;
        if (mode === 'clear') return undefined;
        const range = computeRollingDateRange(mode, { inclusiveEnd: false });
        if (!range) return null;
        return {
          dateFrom: formatLocalIsoOffset(range.start),
          dateTo: formatLocalIsoOffset(range.end),
          identifier: range.identifier,
          displayName: range.displayName
        };
      };

      const readCurrentStoreFilters = () =>
        new Promise((resolve) => {
          if (typeof pipelineStore?.subscribe !== 'function') {
            resolve(null);
            return;
          }
          let settled = false;
          let sub;
          const timer = window.setTimeout(() => {
            if (!settled) {
              settled = true;
              sub?.unsubscribe?.();
              resolve(null);
            }
          }, 3000);
          sub = pipelineStore.subscribe((st) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            sub?.unsubscribe?.();
            resolve({
              appliedFilters: st?.pipelineViewFilters?.appliedFilters || null,
              availableFilters: st?.pipelineViewFilters?.availableFilters?.filters || null
            });
          });
          if (settled) sub?.unsubscribe?.();
        });

      if (getPipelineFilters) {
        const storeSnap = await readCurrentStoreFilters();
        const applied = storeSnap?.appliedFilters || null;
        const rawAvail = storeSnap?.availableFilters || null;
        const hasActiveList = Array.isArray(applied?.activeFilters);
        const safeActiveFilters = hasActiveList
          ? JSON.parse(JSON.stringify(applied.activeFilters))
          : [];
        const rawFilters = applied?.filters ? JSON.parse(JSON.stringify(applied.filters)) : {};
        let safeFilters = rawFilters;
        if (hasActiveList) {
          const activeSet = new Set(
            safeActiveFilters.map((entry) => String(entry || '').trim().toLowerCase())
          );
          safeFilters = {};
          for (const [k, v] of Object.entries(rawFilters)) {
            if (activeSet.has(k.toLowerCase())) {
              safeFilters[k] = v;
            }
          }
        }
        const safeAvailable = {};
        if (rawAvail && typeof rawAvail === 'object') {
          const availKeys = [
            'users',
            'stores',
            'teams',
            'sources',
            'makes',
            'models',
            'years',
            'vehicleStatuses',
            'tags',
            'customerTags',
            'mileages'
          ];
          for (const k of availKeys) {
            if (Array.isArray(rawAvail[k])) {
              safeAvailable[k] = JSON.parse(JSON.stringify(rawAvail[k].slice(0, 250)));
            }
          }
          // Merge full user roster from rawAvail.allUsers (availableFilters.users is filtered to current results).
          const allUsersRaw = rawAvail.allUsers;
          if (allUsersRaw && typeof allUsersRaw === 'object') {
            const extraUsers = [];
            const pushUser = (u) => {
              if (!u || typeof u !== 'object') return;
              const uid = u.userId ?? u.id;
              if (uid === undefined || uid === null || uid === '') return;
              extraUsers.push({
                userId: uid,
                displayName: u.displayName || u.fullName || u.name || String(uid),
                totalCount: u.totalCount ?? null
              });
            };
            if (Array.isArray(allUsersRaw)) {
              for (const u of allUsersRaw) pushUser(u);
            } else {
              for (const val of Object.values(allUsersRaw)) {
                if (Array.isArray(val)) {
                  for (const u of val) pushUser(u);
                } else if (val && typeof val === 'object') {
                  pushUser(val);
                }
              }
            }
            if (extraUsers.length > 0) {
              const seenIds = new Set();
              const mergedUsers = [];
              for (const u of [...(safeAvailable.users || []), ...extraUsers]) {
                const key = String(u?.userId ?? u?.id ?? '').toLowerCase();
                if (!key || seenIds.has(key)) continue;
                seenIds.add(key);
                mergedUsers.push(u);
                if (mergedUsers.length >= 500) break;
              }
              try {
                safeAvailable.users = JSON.parse(JSON.stringify(mergedUsers));
              } catch {
                // Keep existing safeAvailable.users if serialization fails.
              }
            }
          }
        }
        return {
          status: 'ready',
          filters: safeFilters,
          activeFilters: safeActiveFilters,
          availableFilters: safeAvailable,
          excludedStages: leadsDataSvc ? normalizeExcludedStages(window[STAGE_EXCL_SYM]) : [],
          lastAttemptFilter: leadsDataSvc ? normalizeLastAttemptFilter(window[LAST_ATTEMPT_SYM]) : null
        };
      }

      const triggerLeadsTableReload = () => {
        let triggered = false;
        const seenServices = new Set();
        for (const testability of testabilities) {
          const records = testability?._destroyRef?.records;
          if (!records || typeof records.values !== 'function' || records.size > 4096) continue;
          for (const record of records.values()) {
            const val = record?.value;
            if (!val || typeof val !== 'object' || seenServices.has(val)) continue;
            // DriveCentric TableRefreshService: refreshTable() -> refreshSubject$.next() -> tableService.reloadPage() + scrollToTop()
            const hasLiveObserver = (subj) => {
              if (!subj || typeof subj !== 'object') return false;
              if (typeof subj.observed === 'boolean') return subj.observed;
              if (Array.isArray(subj.observers)) return subj.observers.length > 0;
              return true;
            };
            if (typeof val.refreshTable === 'function' && val.refresh$ && val.reload$) {
              seenServices.add(val);
              if (val.refreshSubject$ && !hasLiveObserver(val.refreshSubject$)) continue;
              try {
                val.refreshTable();
                triggered = true;
              } catch {
                // Ignore stale/destroyed service instances.
              }
            } else if (val.refreshSubject$ && typeof val.refreshSubject$.next === 'function' && val.reload$) {
              seenServices.add(val);
              if (!hasLiveObserver(val.refreshSubject$)) continue;
              try {
                val.refreshSubject$.next();
                triggered = true;
              } catch {
                // Ignore stale/destroyed service instances.
              }
            }
          }
        }
        if (!triggered && typeof pipelineStore?.dispatch === 'function') {
          try {
            pipelineStore.dispatch({
              type: '[PipelineView Applied Filters] Filters has changed event'
            });
            triggered = true;
          } catch {
            // Ignore store dispatch errors if route is transitioning.
          }
        }
        return triggered;
      };

      if (setStageExclusions) {
        const { excludedStages, lastAttemptFilter } = installStageFilterHook(
          leadsDataSvc,
          request?.excludedStages !== undefined || request?.stageExclusions !== undefined
            ? request?.excludedStages ?? request?.stageExclusions
            : undefined,
          request?.lastAttemptFilter !== undefined ? request.lastAttemptFilter : undefined
        );
        if (request?.refresh !== false) {
          triggerLeadsTableReload();
        }
        return { status: 'ready', excludedStages, lastAttemptFilter };
      }

      if (applyPipelineFilters) {
        if (
          leadsDataSvc &&
          (request?.excludedStages !== undefined ||
            request?.stageExclusions !== undefined ||
            request?.lastAttemptFilter !== undefined)
        ) {
          installStageFilterHook(
            leadsDataSvc,
            request?.excludedStages !== undefined || request?.stageExclusions !== undefined
              ? request?.excludedStages ?? request?.stageExclusions
              : undefined,
            request?.lastAttemptFilter !== undefined ? request.lastAttemptFilter : undefined
          );
        }

        const dispatch = (action) => {
          if (typeof pipelineStore?.dispatch === 'function') {
            pipelineStore.dispatch(action);
          }
        };

        const rollingDateObj = buildRollingDateFilter(request?.rollingDate);

        if (request?.dateOnly) {
          if (request?.rollingDate === 'clear') {
            dispatch({ type: '[PipelineView Applied Filters] Clear Date filter' });
          } else if (rollingDateObj) {
            dispatch({ type: '[PipelineView Open Filters] Add active filter', filter: 'date' });
            dispatch({ type: '[PipelineView Applied Filters] Set Date filter', date: rollingDateObj });
          }
          return { status: 'ready', dateOnly: true };
        }

        dispatch({ type: '[PipelineView Applied Filters] Clear Filters' });

        const f = request?.filters && typeof request.filters === 'object' ? request.filters : {};
        const arrayDispatchMap = [
          ['stores', '[PipelineView Applied Filters] Set store filters'],
          ['users', '[PipelineView Applied Filters] Set user filter'],
          ['teams', '[PipelineView Applied Filters] Set teams filter'],
          ['sources', '[PipelineView Applied Filters] Set Sources filter'],
          ['makes', '[PipelineView Applied Filters] Set Makes filter'],
          ['models', '[PipelineView Applied Filters] Set Models filter'],
          ['vehicleStatuses', '[PipelineView Applied Filters] Set Vehicle Statuses filter'],
          ['years', '[PipelineView Applied Filters] Set Years filter'],
          ['tags', '[PipelineView Applied Filters] Set Tags filter'],
          ['customerTags', '[PipelineView Applied Filters] Set Customer Tags filter'],
          ['mileages', '[PipelineView Applied Filters] Set Mileages filter'],
          ['appointmentType', '[PipelineView Applied Filters] Set Appointment Type filter'],
          ['appointmentStatus', '[PipelineView Applied Filters] Set Appointment Status filter']
        ];

        let appliedCount = 0;
        for (const [key, actionType] of arrayDispatchMap) {
          if (Array.isArray(f[key]) && f[key].length > 0) {
            dispatch({ type: '[PipelineView Open Filters] Add active filter', filter: key });
            dispatch({ type: actionType, [key]: f[key] });
            appliedCount += 1;
          }
        }

        if (f.appointmentConfirmationStatus !== undefined && f.appointmentConfirmationStatus !== null) {
          const confirmedVal =
            typeof f.appointmentConfirmationStatus === 'object'
              ? f.appointmentConfirmationStatus.confirmed
              : f.appointmentConfirmationStatus;
          if (confirmedVal !== undefined) {
            dispatch({
              type: '[PipelineView Open Filters] Add active filter',
              filter: 'appointmentConfirmationStatus'
            });
            dispatch({
              type: '[PipelineView Applied Filters] Set Appointment Confirmation Status filter',
              confirmed: confirmedVal
            });
            appliedCount += 1;
          }
        }

        if (request?.rollingDate === 'clear') {
          // leave date cleared
        } else if (rollingDateObj) {
          dispatch({ type: '[PipelineView Open Filters] Add active filter', filter: 'date' });
          dispatch({ type: '[PipelineView Applied Filters] Set Date filter', date: rollingDateObj });
          appliedCount += 1;
        } else if (f.date && typeof f.date === 'object') {
          dispatch({ type: '[PipelineView Open Filters] Add active filter', filter: 'date' });
          dispatch({ type: '[PipelineView Applied Filters] Set Date filter', date: f.date });
          appliedCount += 1;
        }

        if (appliedCount === 0) {
          triggerLeadsTableReload();
        }

        return { status: 'ready', appliedCount };
      }
    }

    if (listVisibleLeads || collectAllLeads || detectActiveFields || exportPagesBatch) {
      const rows = new Map();

      // Explicit allowlist of non-PII exportable keys (defense-in-depth over PII_KEYS).
      const ALLOWED_EXPORT_KEYS = new Set([
        'customerId',
        'storeId',
        'storeName',
        'deeplink',
        'currentStageName',
        'sourceDescription',
        'dealDateCreated',
        'appointmentDate',
        'appointmentTime',
        'appointmentStatus',
        'appointmentType',
        'appointmentAssignedTo',
        'appointmentConfirmedBy',
        'appointmentCreatedBy',
        'confirmed',
        'upcomingAppointmentDate',
        'upcomingAppointmentTime',
        'upcomingAppointmentTypeFriendly',
        'latestAppointmentCompletedShow',
        'appointmentGuid',
        'dealGuid',
        'dealId',
        'currentStageDate',
        'dateEngaged',
        'dateVisit',
        'dateProposal',
        'dateSold',
        'dateDelivered',
        'soldStatus',
        'deadReason',
        'isSnoozed',
        'sourceTypeFriendly',
        'sourceDetails',
        'websiteReferrer',
        'responseTime',
        'responseUserTime',
        'dealSales1Profile',
        'dealSales2Profile',
        'dealBDCProfile',
        'closer',
        'customerSales1Profile',
        'customerSales2Profile',
        'customerBDCProfile',
        'serviceAdvisorName',
        'vehicleYearMakeModelTrim',
        'vehicleNewUsed',
        'vehicleYear',
        'vehicleMake',
        'vehicleModel',
        'vehicleTrim',
        'vehicleStockNumber',
        'vehicleVIN',
        'vehicleMSRP',
        'vehicleMileage',
        'tradeVehicle',
        'tradeVIN',
        'tradeStockNumber',
        'tradeMileage',
        'phoneStatus',
        'textStatus',
        'emailStatus',
        'videoStatus',
        'photoStatus',
        'latestAttempt',
        'latestEngagement',
        'lastActivity',
        'lastVisitDate',
        'nextFollowUp',
        'pageViews',
        'timeOnSite',
        'dmsDealNumber',
        'dmsDealType',
        'dmsDateDelivered',
        'dmsFrontGross',
        'dmsBackGross',
        'dmsTotalGross',
        'dmsRetailPrice',
        'dmsMonthlyPayment',
        'dmsTermMonths',
        'dmsapr',
        'dmsTradeAllowance'
      ]);

      // PII fields are permanently locked and never extracted.
      const PII_KEYS = new Set([
        'customerFullName',
        'customerMiniProfile',
        'nickName',
        'customerDOB',
        'customerEmail',
        'customerPhone',
        'customerCellPhone',
        'customerHomePhone',
        'customerWorkPhone',
        'customerStreetAddress1',
        'customerStreetAddress2',
        'customerCity',
        'customerState',
        'customerZip',
        'coBuyerProfile',
        'primaryBuyerProfile',
        'dmsBuyerMiniProfile',
        'dmsCoBuyerMiniProfile',
        'serviceCustomerMiniProfile',
        'appointmentNotes',
        'lastNote',
        'latestDealLogMessage',
        'serviceLeadNotes',
        'roNotes',
        'toNote'
      ]);

      const requestedFields = Array.isArray(request?.fields)
        ? request.fields
            .filter((f) => typeof f === 'string')
            .map((f) => f.trim())
            .filter((f) => f && ALLOWED_EXPORT_KEYS.has(f) && !PII_KEYS.has(f))
        : null;

      const formatCellValue = (val) => {
        if (val === null || val === undefined) return '';
        if (val instanceof Date) {
          if (Number.isNaN(val.getTime()) || val.getUTCFullYear() <= 1) return '';
          return val.toISOString();
        }
        if (typeof val === 'string') {
          const trimmed = val.trim();
          if (/^0001-01-01T/i.test(trimmed)) return '';
          return trimmed;
        }
        if (typeof val === 'number' || typeof val === 'boolean') return String(val);
        if (Array.isArray(val)) {
          return val.map(formatCellValue).filter(Boolean).join('; ');
        }
        if (typeof val === 'object') {
          const fullName =
            (typeof val.fullName === 'string' && val.fullName.trim()) ||
            (typeof val.name === 'string' && val.name.trim()) ||
            [val.firstName, val.lastName].filter((s) => typeof s === 'string' && s.trim()).join(' ').trim();
          if (fullName) return fullName;
          for (const k of ['count', 'total', 'label', 'displayName', 'description', 'date', 'attemptDate', 'value', 'id']) {
            if (val[k] !== null && val[k] !== undefined && (typeof val[k] !== 'object' || val[k] instanceof Date)) {
              const formatted = formatCellValue(val[k]);
              if (formatted !== '') return formatted;
            }
          }
          return '';
        }
        return '';
      };

      const DEFAULT_EXPORT_KEYS = [
        'customerId',
        'storeId',
        'storeName',
        'currentStageName',
        'sourceDescription',
        'dealDateCreated'
      ];

      const extractLeadRecord = (val) => {
        if (!val || typeof val !== 'object') return null;
        const id = normalizeId(val.customerId);
        if (!id) return null;

        const appointmentId = normalizeId(val.appointmentGuid);
        const dealId =
          appointmentId ||
          normalizeId(val.dealGuid) ||
          normalizeId(val.dealId) ||
          (typeof val.dealId === 'number' ? String(val.dealId) : '');
        const rowStoreGuid = normalizeId(val.storeId) || normalizeId(val.storeGuid) || activeStoreId;
        const stage = formatCellValue(val.currentStageName);
        const source = formatCellValue(val.sourceDescription);
        const created = formatCellValue(val.dealDateCreated);

        const record = {
          rowKey: dealId || `${id}|${created}|${stage}|${source}`,
          customerId: id,
          storeGuid: rowStoreGuid,
          storeId: rowStoreGuid,
          stage,
          source,
          created
        };

        const keysToExtract = requestedFields && requestedFields.length > 0 ? requestedFields : DEFAULT_EXPORT_KEYS;
        for (const key of keysToExtract) {
          if (key === 'deeplink' || key === 'customerId' || key === 'storeGuid') continue;
          if (!ALLOWED_EXPORT_KEYS.has(key) || PII_KEYS.has(key)) continue;
          if (key === 'storeId') {
            record.storeId = rowStoreGuid;
            continue;
          }
          if (Object.hasOwn(val, key)) {
            record[key] = formatCellValue(val[key]);
          } else {
            record[key] = '';
          }
        }

        return record;
      };

      const addLeadItem = (val) => {
        const rec = extractLeadRecord(val);
        if (rec && !rows.has(rec.rowKey)) {
          const { rowKey, ...clean } = rec;
          rows.set(rowKey, clean);
          return true;
        }
        return false;
      };

      const firstObservableValue = (obs, timeoutMs = 15000) =>
        new Promise((resolve, reject) => {
          if (!obs || typeof obs.subscribe !== 'function') {
            resolve(null);
            return;
          }
          let settled = false;
          let sub;
          const timer = window.setTimeout(() => {
            if (settled) return;
            settled = true;
            if (sub && typeof sub.unsubscribe === 'function') sub.unsubscribe();
            reject(new Error('Timed out waiting for DriveCentric data'));
          }, timeoutMs);
          const done = (fn, arg) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            if (sub && typeof sub.unsubscribe === 'function') sub.unsubscribe();
            fn(arg);
          };
          sub = obs.subscribe({
            next: (val) => done(resolve, val),
            error: (err) => done(reject, err),
            complete: () => done(resolve, null)
          });
          if (settled && sub && typeof sub.unsubscribe === 'function') {
            sub.unsubscribe();
          }
        });

      const harvestCurrentLeads = () => {
        const seen = new WeakSet();
        const walk = (val, depth = 0) => {
          if (!val || typeof val !== 'object' || depth > 4 || seen.has(val)) return;
          seen.add(val);
          if (Array.isArray(val)) {
            if (val.length > 5000) return;
            for (const item of val) walk(item, depth + 1);
            return;
          }
          if (addLeadItem(val)) return;
          if (normalizeId(val.customerId)) return;
          const keys = Object.keys(val).slice(0, 60);
          for (const k of keys) {
            if (!/^(lead|row|item|data|list|record|pipeline|smart|table|source|value|_value)/i.test(k)) {
              continue;
            }
            try {
              walk(val[k], depth + 1);
            } catch {
              // ignore inaccessible getters
            }
          }
        };

        document.querySelectorAll('table, [role="grid"], tr, [role="row"], [class*="row"]').forEach((el) => {
          if (el.__ngContext__) walk(el.__ngContext__, 0);
        });
        for (const testability of testabilities) {
          const records = testability?._destroyRef?.records;
          if (!records || typeof records.values !== 'function' || records.size > 4096) continue;
          for (const record of records.values()) {
            walk(record?.value, 0);
          }
        }
      };

      const detectTargetTotal = () => {
        const candidates = document.querySelectorAll(
          'drc-smart-header h1, drc-smart-header h2, drc-smart-header h3, drc-smart-header h4, drc-smart-header span'
        );
        for (const el of candidates) {
          if (el.children.length > 0) continue;
          const text = (el.textContent || '').trim();
          const m = text.match(/^([\d,]{1,9})\s+(Leads?|Appointments?)$/i);
          if (m) return Number(m[1].replace(/,/g, ''));
        }
        return 0;
      };

      const EMPTY_SENTINELS = new Set(['', 'Undefined', 'Not Defined', 'No Vehicle', '0m0s']);

      const collectActiveKeysFromItems = (items) => {
        const activeKeys = new Set(['deeplink', 'customerId', 'storeId']);
        if (!Array.isArray(items)) return activeKeys;
        for (const item of items) {
          if (!item || typeof item !== 'object') continue;
          const apptDateStr =
            typeof item.appointmentDate === 'string' ? item.appointmentDate.trim() : '';
          const hasRealAppt = Boolean(
            normalizeId(item.appointmentGuid) ||
              (apptDateStr && !/^0001-01-01T/i.test(apptDateStr))
          );
          for (const key of Object.keys(item)) {
            if (!ALLOWED_EXPORT_KEYS.has(key) || PII_KEYS.has(key) || activeKeys.has(key)) continue;
            if (!hasRealAppt && (key === 'appointmentTime' || key === 'appointmentStatus' || key === 'confirmed')) {
              continue;
            }
            const formatted = formatCellValue(item[key]);
            if (EMPTY_SENTINELS.has(formatted)) continue;
            if ((key === 'vehicleYear' || key === 'vehicleMileage' || key === 'pageViews') && formatted === '0') {
              continue;
            }
            activeKeys.add(key);
          }
        }
        return activeKeys;
      };

      const collectViaAngularSmartListService = async (sampleOnly = false) => {
        let leadsDataSvc = null;
        let apptsDataSvc = null;

        for (const testability of testabilities) {
          const records = testability?._destroyRef?.records;
          if (!records || typeof records.values !== 'function' || records.size > 4096) continue;
          for (const record of records.values()) {
            const svc = record?.value;
            if (!svc || typeof svc !== 'object' || typeof svc.getData !== 'function') continue;
            if (
              typeof svc.smartListService?.getSmartListDetails === 'function' &&
              svc.currentSmartListService &&
              svc.store
            ) {
              leadsDataSvc = svc;
            } else if (
              typeof svc.appointmentsService?.getAppointments === 'function' &&
              svc.appointmentFiltersService
            ) {
              apptsDataSvc = svc;
            }
          }
        }

        const headerTitle = (
          document.querySelector(
            'drc-smart-header .smart-list-header__title, drc-smart-header h1, drc-smart-header h2, drc-smart-header'
          )?.textContent || ''
        ).trim();
        const isApptsView =
          /appointment/i.test(headerTitle) ||
          /appointment/i.test(`${location.pathname}${location.hash}`);
        const activeSvc = isApptsView && apptsDataSvc ? apptsDataSvc : leadsDataSvc || apptsDataSvc;
        if (!activeSvc) return null;

        const isApptsSvc = activeSvc === apptsDataSvc;
        const targetTotal =
          (isApptsSvc
            ? Number(activeSvc.totalCountSubject?.getValue?.() || activeSvc.totalCountSubject?._value || 0)
            : Number(activeSvc.currentSmartListService?.smartListItemsCount || 0)) ||
          detectTargetTotal() ||
          0;

        const originalPageSize = activeSvc.pageSize;
        const originalPageNumber = activeSvc.pageNumber;
        const originalSort = activeSvc.sort;

        // Fetch in large batches (500/page for Leads; 100/page with fallback to DriveCentric's pageSize for Appointments).
        let effectiveBatchSize = sampleOnly
          ? Math.min(50, typeof originalPageSize === 'number' && originalPageSize > 0 ? originalPageSize : 30)
          : isApptsSvc
            ? 100
            : 500;
        const maxPages = sampleOnly ? 1 : 200;

        const toDateOrUndefined = (d) => {
          if (!d) return undefined;
          if (d instanceof Date) {
            return Number.isNaN(d.getTime()) || d.getUTCFullYear() <= 1 ? undefined : d;
          }
          if (typeof d.toDate === 'function') {
            const dt = d.toDate();
            return dt instanceof Date && !Number.isNaN(dt.getTime()) && dt.getUTCFullYear() > 1
              ? dt
              : undefined;
          }
          if (typeof d === 'string' || typeof d === 'number') {
            if (typeof d === 'string' && /^0001-01-01T/i.test(d.trim())) return undefined;
            const dt = new Date(d);
            return Number.isNaN(dt.getTime()) || dt.getUTCFullYear() <= 1 ? undefined : dt;
          }
          return undefined;
        };

        const hasDateRange = (obj) => Boolean(obj && (obj.startDate || obj.endDate));

        const fetchPage = async (page, pageSizeOverride) => {
          const sizeToUse = pageSizeOverride || effectiveBatchSize;
          if (isApptsSvc) {
            const rawSort = activeSvc.sort$?.getValue?.() || activeSvc.sort$?._value;
            const sortVal =
              rawSort && typeof rawSort === 'object' && Object.hasOwn(rawSort, 'orderBy')
                ? rawSort
                : { orderBy: null };
            const dp = activeSvc.datePickerService;
            const dateBetweenVal = activeSvc.dateBetween$?.getValue?.() || activeSvc.dateBetween$?._value;
            const dpDatesVal = dp?.datesSubject$?.getValue?.() || dp?.datesSubject$?._value;
            const rangeVal =
              (hasDateRange(dateBetweenVal) && dateBetweenVal) ||
              (hasDateRange(dpDatesVal) && dpDatesVal) ||
              (dp?.startDateValue || dp?.endDateValue
                ? { startDate: dp.startDateValue, endDate: dp.endDateValue }
                : {});
            const filtersVal = activeSvc.appointmentFiltersService?.appliedFilters;
            const startDate = toDateOrUndefined(rangeVal?.startDate);
            const endDate = toDateOrUndefined(rangeVal?.endDate);
            const bypassSym = Symbol.for('dcLeadDeeplinkBypassPagerOnceV1');
            const exportBatchSym = Symbol.for('dcLeadDeeplinkExportBatchOnceV1');
            let apptObs;
            if (sampleOnly) {
              window[bypassSym] = true;
            } else {
              window[exportBatchSym] = true;
            }
            try {
              apptObs = activeSvc.appointmentsService.getAppointments(
                sizeToUse,
                page,
                sortVal,
                filtersVal,
                startDate,
                endDate
              );
            } finally {
              window[bypassSym] = false;
              window[exportBatchSym] = false;
            }
            return firstObservableValue(apptObs);
          }
          let obs;
          if (typeof originalPageSize === 'number') {
            activeSvc.pageSize = sizeToUse;
          }
          const bypassSym = Symbol.for('dcLeadDeeplinkBypassPagerOnceV1');
          try {
            obs = activeSvc.getData(page, originalSort);
          } finally {
            if (typeof originalPageSize === 'number') {
              activeSvc.pageSize = originalPageSize;
            }
          }
          if (sampleOnly) {
            window[bypassSym] = true;
            try {
              return await firstObservableValue(obs);
            } finally {
              window[bypassSym] = false;
            }
          }
          return firstObservableValue(obs);
        };

        if (exportPagesBatch) {
          const reqPages = Array.isArray(request?.pages)
            ? request.pages.filter((p) => Number.isInteger(p) && p >= 0)
            : [isApptsSvc ? 1 : originalPageNumber === 0 ? 0 : 1];
          const requestedSize =
            Number.isInteger(request?.pageSize) && request.pageSize > 0
              ? request.pageSize
              : effectiveBatchSize;
          effectiveBatchSize = requestedSize;

          const startPage = isApptsSvc ? 1 : originalPageNumber === 0 ? 0 : 1;
          const keysToReturn =
            requestedFields && requestedFields.length > 0 ? requestedFields : DEFAULT_EXPORT_KEYS;

          const toCompactRow = (item) => {
            const rec = extractLeadRecord(item);
            if (!rec) return null;
            const storeGuid = rec.storeGuid || activeStoreId;
            const storeParam = storeGuid ? `?storeId=${encodeURIComponent(storeGuid)}` : '';
            const cells = keysToReturn.map((key) => {
              if (key === 'deeplink') return `drivecentric://lead/${rec.customerId}${storeParam}`;
              if (key === 'customerId') return rec.customerId;
              if (key === 'storeId' || key === 'storeGuid') return storeGuid;
              return rec[key] ?? '';
            });
            return [rec.rowKey, rec.customerId, ...cells];
          };

          const fetchOne = async (page) => {
            try {
              const res = await fetchPage(page, effectiveBatchSize);
              return { page, ok: true, res };
            } catch (err) {
              if (isApptsSvc && page === 1 && reqPages.length === 1) {
                const fallbackSize =
                  typeof originalPageSize === 'number' && originalPageSize > 0 ? originalPageSize : 30;
                if (fallbackSize !== effectiveBatchSize) {
                  effectiveBatchSize = fallbackSize;
                  const res = await fetchPage(page, effectiveBatchSize);
                  return { page, ok: true, res };
                }
              }
              return {
                page,
                ok: false,
                status: err?.status || 0,
                error: err?.message || String(err)
              };
            }
          };

          const exportRawCountsSym = Symbol.for('dcLeadDeeplinkExportRawCountsV1');
          const rawCountsMap = new Map();
          window[exportRawCountsSym] = rawCountsMap;
          let settled;
          try {
            settled = await Promise.all(reqPages.map((p) => fetchOne(p)));
          } finally {
            if (window[exportRawCountsSym] === rawCountsMap) {
              delete window[exportRawCountsSym];
            }
          }
          const compactRows = [];
          const pageCounts = {};
          const failedPages = [];
          let rateLimited = false;
          let resolvedTargetTotal = targetTotal;

          for (const outcome of settled) {
            if (!outcome.ok) {
              failedPages.push({ page: outcome.page, status: outcome.status, error: outcome.error });
              if (outcome.status === 429 || outcome.status === 503) rateLimited = true;
              continue;
            }
            const res = outcome.res;
            if (!resolvedTargetTotal) {
              const apiTotal = Number(res?.totalCount ?? res?.total ?? 0);
              if (apiTotal > 0) resolvedTargetTotal = apiTotal;
            }
            const items = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
            // Use raw pre-stage-filter server count so pages with 0 matching stages never truncate export.
            pageCounts[outcome.page] = rawCountsMap.has(outcome.page)
              ? rawCountsMap.get(outcome.page)
              : items.length;
            for (const item of items) {
              const row = toCompactRow(item);
              if (row) compactRows.push(row);
            }
          }

          return {
            status: 'ready',
            method: isApptsSvc ? 'angular-appointments' : 'angular-service',
            activeStoreId,
            targetTotal: resolvedTargetTotal,
            effectiveBatchSize,
            startPage,
            pageCounts,
            failedPages,
            rateLimited,
            rows: compactRows
          };
        }

        try {
          let emptyOrDuplicateStreak = 0;
          const startPage = isApptsSvc ? 1 : originalPageNumber === 0 ? 0 : 1;

          for (let i = 0; i < maxPages; i += 1) {
            const page = startPage + i;
            let res;
            try {
              res = await fetchPage(page);
            } catch (err) {
              if (isApptsSvc && i === 0) {
                const fallbackSize =
                  typeof originalPageSize === 'number' && originalPageSize > 0 ? originalPageSize : 30;
                if (fallbackSize !== effectiveBatchSize) {
                  effectiveBatchSize = fallbackSize;
                  res = await fetchPage(page, effectiveBatchSize);
                } else {
                  throw err;
                }
              } else {
                throw err;
              }
            }

            const items = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
            if (items.length === 0) {
              if (!isApptsSvc && i === 0 && startPage === 1) {
                const res0 = await fetchPage(0);
                const items0 = Array.isArray(res0?.items) ? res0.items : Array.isArray(res0) ? res0 : [];
                if (sampleOnly) {
                  return {
                    status: 'ready',
                    sampledCount: items0.length,
                    activeFields: Array.from(collectActiveKeysFromItems(items0))
                  };
                }
                items0.forEach(addLeadItem);
              }
              break;
            }

            if (sampleOnly) {
              return {
                status: 'ready',
                sampledCount: items.length,
                activeFields: Array.from(collectActiveKeysFromItems(items))
              };
            }

            let added = 0;
            for (const item of items) {
              if (addLeadItem(item)) added += 1;
            }

            if (targetTotal && rows.size >= targetTotal) break;
            if (!targetTotal && items.length < effectiveBatchSize) break;

            if (added === 0) {
              emptyOrDuplicateStreak += 1;
              if (emptyOrDuplicateStreak >= 2) break;
            } else {
              emptyOrDuplicateStreak = 0;
            }

            await new Promise((resolve) => window.setTimeout(resolve, 40));
          }

          return {
            status: 'ready',
            method: isApptsSvc ? 'angular-appointments' : 'angular-service',
            activeStoreId,
            targetTotal,
            leads: Array.from(rows.values())
          };
        } catch {
          return null;
        } finally {
          if (!isApptsSvc && typeof originalPageSize === 'number') {
            activeSvc.pageSize = originalPageSize;
          }
          if (originalPageNumber !== undefined) {
            activeSvc.pageNumber = originalPageNumber;
          }
          if (originalSort !== undefined) {
            activeSvc.sort = originalSort;
          }
        }
      };

      if (exportPagesBatch) {
        const batchResult = await collectViaAngularSmartListService(false);
        if (batchResult) return batchResult;
        return {
          status: 'unavailable',
          detail: 'Smart List Angular service not found on this view.'
        };
      }

      if (detectActiveFields) {
        const sampleResult = await collectViaAngularSmartListService(true);
        if (sampleResult && Array.isArray(sampleResult.activeFields) && sampleResult.sampledCount > 0) {
          return sampleResult;
        }
        return {
          status: 'ready',
          sampledCount: 0,
          activeFields: []
        };
      }

      if (collectAllLeads) {
        // 1. Prefer DriveCentric's native Angular Smart List service (zero scrolling, scales to 30k+ leads).
        const serviceResult = await collectViaAngularSmartListService();
        if (serviceResult && serviceResult.leads.length > 0) {
          return serviceResult;
        }

        // 2. Fallback: harvest currently loaded Angular memory.
        harvestCurrentLeads();
        return {
          status: 'ready',
          method: 'memory-snapshot',
          activeStoreId,
          targetTotal: detectTargetTotal(),
          leads: Array.from(rows.values())
        };
      }

      harvestCurrentLeads();
      return {
        status: 'ready',
        activeStoreId,
        leads: Array.from(rows.values())
      };
    }

    if (listStores) {
      const discovered = new Map();
      const addStoreCandidate = (obj) => {
        if (!obj || typeof obj !== 'object') return;
        const guid =
          normalizeId(obj.storeGuid) ||
          normalizeId(obj.guid) ||
          normalizeId(obj.storeId) ||
          normalizeId(obj.id) ||
          normalizeId(obj.crmStoreId);
        const name =
          (typeof obj.storeName === 'string' && obj.storeName.trim()) ||
          (typeof obj.name === 'string' && obj.name.trim()) ||
          (typeof obj.displayName === 'string' && obj.displayName.trim()) ||
          (typeof obj.dealershipName === 'string' && obj.dealershipName.trim()) ||
          '';
        if (guid && name && !discovered.has(guid)) {
          discovered.set(guid, {
            guid,
            name,
            numericId:
              typeof obj.id === 'number'
                ? obj.id
                : typeof obj.storeId === 'number'
                  ? obj.storeId
                  : null,
            isActive: guid === activeStoreId
          });
        }
      };

      const scanValue = (val, depth = 0) => {
        if (!val || depth > 3) return;
        if (Array.isArray(val)) {
          if (val.length > 500) return;
          for (const item of val) {
            addStoreCandidate(item);
            if (depth < 2) scanValue(item, depth + 1);
          }
          return;
        }
        if (typeof val === 'object') {
          addStoreCandidate(val);
          if (typeof val.getValue === 'function') {
            try {
              scanValue(val.getValue(), depth + 1);
            } catch {
              // ignore
            }
          }
          if ('_value' in val) scanValue(val._value, depth + 1);
          if ('value' in val) scanValue(val.value, depth + 1);
        }
      };

      for (const key of Object.keys(store)) {
        try {
          scanValue(store[key], 0);
        } catch {
          // ignore
        }
      }

      const SAFE_STORE_GETTERS = [
        'getStoreGuid',
        'getCurrentStoreId',
        'getStoreId',
        'getStore',
        'getStores',
        'getAvailableStores',
        'getUserStores',
        'getAllStores'
      ];
      for (const method of SAFE_STORE_GETTERS) {
        if (typeof store[method] !== 'function') continue;
        try {
          scanValue(store[method](), 0);
        } catch {
          // ignore
        }
      }

      for (const testability of testabilities) {
        const records = testability?._destroyRef?.records;
        if (!records || typeof records.values !== 'function' || records.size > 4096) continue;
        for (const record of records.values()) {
          const svc = record?.value;
          if (!svc || typeof svc !== 'object' || svc === store) continue;
          for (const key of Object.keys(svc)) {
            if (!/store|dealer/i.test(key)) continue;
            try {
              scanValue(svc[key], 0);
            } catch {
              // ignore
            }
          }
        }
      }

      return {
        status: 'ready',
        activeStoreId,
        stores: Array.from(discovered.values()).sort((a, b) => a.name.localeCompare(b.name))
      };
    }

    if (open && requiredStoreId && activeStoreId !== requiredStoreId) {
      return { status: 'wrong-store', activeStoreId, requiredStoreId };
    }

    const visible = (selector) =>
      Array.from(document.querySelectorAll(selector)).filter((element) => {
        if (!element.isConnected || !element.getClientRects().length) return false;
        const style = window.getComputedStyle(element);
        return (
          style.display !== 'none' &&
          style.visibility !== 'hidden' &&
          style.visibility !== 'collapse'
        );
      });

    const isLeadCarouselDialog = (dialog) => {
      const instance = dialog?.ref?.componentInstance?.componentRef?.instance;
      const selectedId = normalizeId(instance?.selectedPayload?.customerId);
      const ids = instance?.payload?.customerIds;
      return Boolean(
        selectedId &&
          Array.isArray(ids) &&
          ids.length > 0 &&
          ids.length <= 10000 &&
          ids.every((id) => normalizeId(id)) &&
          ids.some((id) => normalizeId(id) === selectedId)
      );
    };

    const readModal = () => {
      const dialogs = opener.dialogService.openDialogs;
      if (!Array.isArray(dialogs) || dialogs.length > 32) return null;
      const carousels = visible('drc-carousel');
      const cards = visible('drc-deal-card');
      const selections = [];
      const leadDialogs = [];
      const nonLeadDialogs = [];

      for (const dialog of dialogs) {
        if (isLeadCarouselDialog(dialog)) {
          const instance = dialog.ref.componentInstance.componentRef.instance;
          const selectedId = normalizeId(instance.selectedPayload.customerId);
          selections.push({ customerId: selectedId, count: instance.payload.customerIds.length });
          leadDialogs.push(dialog);
        } else {
          nonLeadDialogs.push(dialog);
        }
      }

      const topSelection = selections.length > 0 ? selections[selections.length - 1] : null;
      const singleSelection =
        carousels.length >= 1 && cards.length >= 1 && selections.length === 1
          ? selections[0]
          : null;
      return {
        dialogs,
        leadDialogs,
        nonLeadDialogs,
        carousels,
        cards,
        selections,
        topSelection,
        selection: singleSelection
      };
    };

    let current = readModal();
    if (!current) return { status: 'unavailable' };

    if (capture) {
      if (!current.carousels.length && !current.cards.length) {
        return { status: 'no-current-lead', crmStoreId: activeStoreId };
      }
      if (!current.topSelection || readStoreId() !== activeStoreId) {
        return { status: 'unavailable', crmStoreId: activeStoreId };
      }
      return {
        status: 'ready',
        target: {
          provider: 'drivecentric',
          customerId: current.topSelection.customerId,
          crmStoreId: activeStoreId
        }
      };
    }

    const hasBlockingDialog = (state) =>
      Boolean(
        state.dialogs.length ||
          state.carousels.length ||
          state.cards.length ||
          visible("mat-dialog-container, [role='dialog'], .modal.show").length
      );

    if (switchStore) {
      if (activeStoreId === requiredStoreId) {
        return { status: 'already-in-store', activeStoreId };
      }

      // Protect unsaved work: never switch stores / reload over a blocking modal.
      if (hasBlockingDialog(current)) {
        if (
          modalBehavior === 'block' ||
          current.nonLeadDialogs.length > 0 ||
          current.leadDialogs.length === 0
        ) {
          return { status: 'close-current-lead', crmStoreId: activeStoreId };
        }
      }

      pending = {};
      window[pendingKey] = pending;

      const changeStoreSvcs = new Set();
      for (const testability of testabilities) {
        const records = testability?._destroyRef?.records;
        if (!records || typeof records.values !== 'function' || records.size > 4096) continue;
        for (const record of records.values()) {
          const svc = record?.value;
          if (
            svc &&
            typeof svc === 'object' &&
            typeof svc.changeStore === 'function' &&
            typeof svc.getSelectableStores === 'function'
          ) {
            changeStoreSvcs.add(svc);
          }
        }
      }
      if (changeStoreSvcs.size !== 1) {
        return { status: 'unavailable', detail: 'DriveCentric store-switch service unavailable' };
      }
      const [changeStoreSvc] = changeStoreSvcs;

      const awaitRxOrPromise = (source, timeoutMs) =>
        new Promise((resolve) => {
          if (source && typeof source.subscribe === 'function') {
            let settled = false;
            let sub;
            const timer = window.setTimeout(() => {
              if (!settled) {
                settled = true;
                sub?.unsubscribe?.();
                resolve({ ok: false, timedOut: true, hasValue: false, value: null });
              }
            }, timeoutMs);
            sub = source.subscribe({
              next: (val) => {
                if (settled) return;
                settled = true;
                window.clearTimeout(timer);
                sub?.unsubscribe?.();
                resolve({ ok: true, timedOut: false, hasValue: true, value: val });
              },
              error: () => {
                if (settled) return;
                settled = true;
                window.clearTimeout(timer);
                resolve({ ok: false, timedOut: false, hasValue: false, value: null });
              },
              complete: () => {
                if (settled) return;
                settled = true;
                window.clearTimeout(timer);
                resolve({ ok: true, timedOut: false, hasValue: false, value: null });
              }
            });
            if (settled) sub?.unsubscribe?.();
            return;
          }
          if (source && typeof source.then === 'function') {
            let settled = false;
            const timer = window.setTimeout(() => {
              if (!settled) {
                settled = true;
                resolve({ ok: false, timedOut: true, hasValue: false, value: null });
              }
            }, timeoutMs);
            Promise.resolve(source).then(
              (val) => {
                if (settled) return;
                settled = true;
                window.clearTimeout(timer);
                resolve({ ok: true, timedOut: false, hasValue: true, value: val });
              },
              () => {
                if (settled) return;
                settled = true;
                window.clearTimeout(timer);
                resolve({ ok: false, timedOut: false, hasValue: false, value: null });
              }
            );
            return;
          }
          resolve({ ok: true, timedOut: false, hasValue: true, value: source });
        });

      const extractSelectableStoreGuids = (root) => {
        const guids = new Set();
        const seen = new WeakSet();
        let visited = 0;
        const walk = (val, depth) => {
          if (val == null || depth > 4 || visited > 1024) return;
          visited += 1;
          if (typeof val === 'string') {
            const id = normalizeId(val);
            if (id) guids.add(id);
            return;
          }
          if (typeof val !== 'object') return;
          if (seen.has(val)) return;
          seen.add(val);
          if (Array.isArray(val)) {
            for (const item of val) walk(item, depth + 1);
            return;
          }
          for (const [k, v] of Object.entries(val)) {
            if (typeof v === 'string') {
              if (/^(store)?(guid|id)$/i.test(k) || k === 'uuid') {
                const id = normalizeId(v);
                if (id) guids.add(id);
              }
            } else if (v && typeof v === 'object') {
              walk(v, depth + 1);
            }
          }
        };
        walk(root, 0);
        return guids;
      };

      // Pre-check that the authenticated user can actually select the requested store before mutating session.
      let selectableRaw;
      try {
        selectableRaw = changeStoreSvc.getSelectableStores();
      } catch {
        return { status: 'switch-failed', activeStoreId, requiredStoreId };
      }
      const selectableOutcome = await awaitRxOrPromise(selectableRaw, 8000);
      if (!selectableOutcome.ok || !selectableOutcome.hasValue || selectableOutcome.value == null) {
        return { status: 'switch-failed', activeStoreId, requiredStoreId };
      }
      const selectableGuids = extractSelectableStoreGuids(selectableOutcome.value);
      if (!selectableGuids.has(requiredStoreId)) {
        return { status: 'no-store-access', activeStoreId, requiredStoreId };
      }

      let switchObs;
      try {
        switchObs = changeStoreSvc.changeStore(requiredStoreId);
      } catch {
        return { status: 'switch-failed', activeStoreId, requiredStoreId };
      }
      if (!switchObs || typeof switchObs.subscribe !== 'function') {
        return { status: 'switch-failed', activeStoreId, requiredStoreId };
      }
      const switchOutcome = await awaitRxOrPromise(switchObs, 12000);
      if (!switchOutcome.ok || !switchOutcome.hasValue || switchOutcome.value == null) {
        return {
          status: switchOutcome.timedOut ? 'switch-timeout' : 'switch-failed',
          activeStoreId,
          requiredStoreId
        };
      }
      const switchRes = switchOutcome.value;
      if (typeof switchRes === 'object') {
        if (
          switchRes.error ||
          switchRes.errors ||
          switchRes.success === false ||
          switchRes.ok === false
        ) {
          return { status: 'switch-failed', activeStoreId, requiredStoreId };
        }
        if (switchRes.hasStoreGroupChanged) {
          return { status: 'relogin-required', activeStoreId, requiredStoreId };
        }
        return { status: 'switched', previousStoreId: activeStoreId, requiredStoreId };
      }
      if (switchRes === true) {
        return { status: 'switched', previousStoreId: activeStoreId, requiredStoreId };
      }
      return { status: 'switch-failed', activeStoreId, requiredStoreId };
    }

    // If the topmost open modal is already this customer, nothing to do.
    if (current.topSelection?.customerId === customerId) {
      return { status: 'already-open', customerId, crmStoreId: activeStoreId };
    }

    // Acquire per-tab lock BEFORE any async close/wait to prevent concurrent openCarousel races.
    pending = {};
    window[pendingKey] = pending;

    if (hasBlockingDialog(current)) {
      if (modalBehavior === 'block') {
        return { status: 'close-current-lead', crmStoreId: activeStoreId };
      }

      if (modalBehavior === 'auto-close') {
        // Never dismiss unrelated edit/confirmation dialogs; only auto-close lead carousels.
        if (current.nonLeadDialogs.length > 0 || current.leadDialogs.length === 0) {
          return { status: 'close-current-lead', crmStoreId: activeStoreId };
        }

        for (const dialog of [...current.leadDialogs]) {
          try {
            dialog?.ref?.close?.();
          } catch {
            // ignore individual dialog close errors
          }
        }

        for (let i = 0; i < 20; i += 1) {
          await new Promise((resolve) => window.setTimeout(resolve, 60));
          current = readModal();
          if (current && !hasBlockingDialog(current)) break;
        }

        if (!current || hasBlockingDialog(current)) {
          return { status: 'close-current-lead', crmStoreId: activeStoreId };
        }
      }
      // If modalBehavior === 'stack', fall through and open directly on top.
    }

    const previousDialogCount = current.dialogs.length;
    let rejected = false;

    const opened = opener.openCarousel({
      index: 0,
      customerIds: [customerId],
      dealIds: ['']
    });
    if (opened && typeof opened.then === 'function') {
      Promise.resolve(opened).catch(() => {
        rejected = true;
      });
    }

    for (let attempt = 0; attempt < 80; attempt += 1) {
      if (rejected) return { status: 'failed' };
      if (requiredStoreId && readStoreId() !== requiredStoreId) {
        return { status: 'wrong-store' };
      }
      const result = readModal();
      if (!result) return { status: 'failed' };

      if (modalBehavior === 'stack') {
        if (
          result.dialogs.length > previousDialogCount &&
          result.topSelection?.customerId === customerId
        ) {
          return {
            status: 'opened',
            mode: 'stack',
            openCount: result.dialogs.length,
            customerId,
            crmStoreId: activeStoreId
          };
        }
      } else if (result.selection) {
        const ok =
          result.dialogs.length === 1 &&
          result.selection.customerId === customerId &&
          result.selection.count === 1;
        return {
          status: ok ? 'opened' : 'failed',
          mode: modalBehavior,
          customerId,
          crmStoreId: activeStoreId
        };
      }
      await new Promise((resolve) => window.setTimeout(resolve, 100));
    }

    return { status: 'failed', detail: 'Timed out waiting for lead modal' };
  } catch (err) {
    return { status: 'failed', detail: err?.message || String(err) };
  } finally {
    if (pending && window[pendingKey] === pending) {
      delete window[pendingKey];
    }
  }
}
