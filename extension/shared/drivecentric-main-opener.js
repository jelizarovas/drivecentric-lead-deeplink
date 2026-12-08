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
  if (
    !capture &&
    !open &&
    !listStores &&
    !getStoreIdOnly &&
    !listVisibleLeads &&
    !collectAllLeads &&
    !detectActiveFields &&
    !exportPagesBatch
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

    if (open && window[pendingKey]) return { status: 'busy' };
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
            return firstObservableValue(
              activeSvc.appointmentsService.getAppointments(
                sizeToUse,
                page,
                sortVal,
                filtersVal,
                startDate,
                endDate
              )
            );
          }
          let obs;
          if (typeof originalPageSize === 'number') {
            activeSvc.pageSize = sizeToUse;
          }
          try {
            obs = activeSvc.getData(page, originalSort);
          } finally {
            if (typeof originalPageSize === 'number') {
              activeSvc.pageSize = originalPageSize;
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

          const settled = await Promise.all(reqPages.map((p) => fetchOne(p)));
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
            pageCounts[outcome.page] = items.length;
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

    // If the topmost open modal is already this customer, nothing to do.
    if (current.topSelection?.customerId === customerId) {
      return { status: 'already-open', customerId, crmStoreId: activeStoreId };
    }

    // Acquire per-tab lock BEFORE any async close/wait to prevent concurrent openCarousel races.
    pending = {};
    window[pendingKey] = pending;

    const hasBlockingDialog = (state) =>
      Boolean(
        state.dialogs.length ||
          state.carousels.length ||
          state.cards.length ||
          visible("mat-dialog-container, [role='dialog'], .modal.show").length
      );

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
