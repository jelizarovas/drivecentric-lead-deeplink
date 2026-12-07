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
  if (!capture && !open && !listStores && !getStoreIdOnly && !listVisibleLeads && !collectAllLeads) {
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

    if (listVisibleLeads || collectAllLeads) {
      const rows = new Map();

      const includePii = Boolean(request?.includePii);

      const pickString = (...candidates) => {
        for (const c of candidates) {
          if (typeof c === 'string' && c.trim()) return c.trim();
          if (typeof c === 'number' && Number.isFinite(c)) return String(c);
        }
        return '';
      };

      const extractLeadRecord = (val) => {
        if (!val || typeof val !== 'object') return null;
        const id = normalizeId(val.customerId);
        if (!id) return null;
        const dealId =
          normalizeId(val.dealId) ||
          normalizeId(val.leadId) ||
          (typeof val.id === 'string' && uuid.test(val.id.trim()) ? val.id.trim().toLowerCase() : '');
        const rowStoreGuid =
          normalizeId(val.storeGuid) ||
          normalizeId(val.storeId) ||
          normalizeId(val.dealStoreGuid) ||
          normalizeId(val.crmStoreId) ||
          normalizeId(val.store?.storeGuid) ||
          normalizeId(val.store?.guid) ||
          normalizeId(val.store?.id) ||
          '';
        const stage = pickString(val.currentStageName, val.stageName, val.stage);
        const source = pickString(val.sourceDescription, val.sourceName, val.source);
        const created = pickString(val.dealDateCreated, val.dateCreated, val.createdDate);
        const vehicle = pickString(
          val.vehicleYearMakeModelTrim,
          val.vehicleDescription,
          [val.vehicleYear, val.vehicleMake, val.vehicleModel, val.vehicleTrim].filter(Boolean).join(' ')
        );
        const stockNumber = pickString(val.vehicleStockNumber, val.stockNumber);
        const salesRep = pickString(
          val.dealSales1Profile?.fullName,
          val.dealSales1Profile?.name,
          [val.dealSales1Profile?.firstName, val.dealSales1Profile?.lastName].filter(Boolean).join(' '),
          val.dealSales1Name,
          val.salesRepName
        );
        const phoneCount = pickString(val.phoneStatus?.count, val.phoneStatus?.total, val.phoneCount, val.phoneStatus);
        const textCount = pickString(val.textStatus?.count, val.textStatus?.total, val.textCount, val.textStatus);
        const videoCount = pickString(val.videoStatus?.count, val.videoStatus?.total, val.videoCount, val.videoStatus);
        const lastAttempt = pickString(
          val.latestAttempt?.date,
          val.latestAttempt?.attemptDate,
          val.latestAttempt?.description,
          val.latestAttempt
        );

        const record = {
          rowKey: dealId || `${id}|${created}|${stage}|${source}`,
          customerId: id,
          storeGuid: rowStoreGuid || activeStoreId,
          stage,
          source,
          created,
          vehicle,
          stockNumber,
          salesRep,
          phoneCount,
          textCount,
          videoCount,
          lastAttempt
        };

        if (includePii) {
          record.customerName = pickString(
            val.customerMiniProfile?.fullName,
            val.customerMiniProfile?.name,
            [val.customerMiniProfile?.firstName, val.customerMiniProfile?.lastName].filter(Boolean).join(' '),
            val.customerName,
            [val.firstName, val.lastName].filter(Boolean).join(' ')
          );
          record.customerPhone = pickString(
            val.customerMiniProfile?.mobilePhone,
            val.customerMiniProfile?.phone,
            val.customerPhone,
            val.phone
          );
          record.customerEmail = pickString(
            val.customerMiniProfile?.email,
            val.customerEmail,
            val.email
          );
          record.customerCity = pickString(
            val.customerCity,
            val.customerMiniProfile?.city,
            val.city
          );
          record.customerAddress = pickString(
            val.customerAddress,
            val.customerMiniProfile?.address,
            val.address
          );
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
        const candidates = document.querySelectorAll('h1, h2, h3, h4, span, div');
        for (const el of candidates) {
          if (el.children.length > 0) continue;
          const text = (el.textContent || '').trim();
          const m = text.match(/^(\d{1,6})\s+(Leads?|Appointments?)$/i);
          if (m) return Number(m[1]);
        }
        return 0;
      };

      const collectViaAngularSmartListService = async () => {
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
            } else if (typeof svc.appointmentsService?.getAppointments === 'function') {
              apptsDataSvc = svc;
            }
          }
        }

        const isApptsView = /appointment/i.test(location.pathname);
        const activeSvc = isApptsView && apptsDataSvc ? apptsDataSvc : leadsDataSvc || apptsDataSvc;
        if (!activeSvc) return null;

        const targetTotal =
          Number(activeSvc.currentSmartListService?.smartListItemsCount) ||
          detectTargetTotal() ||
          0;

        const originalPageSize = activeSvc.pageSize;
        const originalPageNumber = activeSvc.pageNumber;
        const originalSort = activeSvc.sort;

        // Fetch in large batches (500/page, up to 100 pages = 50,000 leads) using DriveCentric's signed-in HttpClient.
        const batchSize = 500;
        const maxPages = 100;

        try {
          if (typeof originalPageSize === 'number') {
            activeSvc.pageSize = batchSize;
          }

          let emptyOrDuplicateStreak = 0;
          const startPage = originalPageNumber === 0 ? 0 : 1;

          for (let i = 0; i < maxPages; i += 1) {
            const page = startPage + i;
            let res;
            if (activeSvc === apptsDataSvc && typeof activeSvc.dateBetween$?.getValue === 'function') {
              const range = activeSvc.dateBetween$.getValue();
              res = await firstObservableValue(activeSvc.getData(page, originalSort, undefined, range));
            } else {
              res = await firstObservableValue(activeSvc.getData(page, originalSort));
            }

            const items = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
            if (items.length === 0) {
              // If 1-based page 1 returned empty on first attempt, retry 0-based page 0 once.
              if (i === 0 && startPage === 1) {
                const res0 = await firstObservableValue(activeSvc.getData(0, originalSort));
                const items0 = Array.isArray(res0?.items) ? res0.items : [];
                items0.forEach(addLeadItem);
              }
              break;
            }

            let added = 0;
            for (const item of items) {
              if (addLeadItem(item)) added += 1;
            }

            if (targetTotal && rows.size >= targetTotal) break;
            if (items.length < Math.min(batchSize, 25)) break;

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
            method: 'angular-service',
            activeStoreId,
            targetTotal,
            leads: Array.from(rows.values())
          };
        } catch {
          return null;
        } finally {
          if (typeof originalPageSize === 'number') {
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

      const storeMethods = new Set();
      let proto = Object.getPrototypeOf(store);
      while (proto && proto !== Object.prototype) {
        for (const key of Object.getOwnPropertyNames(proto)) {
          if (key === 'constructor') continue;
          storeMethods.add(key);
        }
        proto = Object.getPrototypeOf(proto);
      }

      for (const key of Object.keys(store)) {
        try {
          scanValue(store[key], 0);
        } catch {
          // ignore
        }
      }

      for (const method of storeMethods) {
        if (!/^(get|list|all|current|user|available|active)?.*store/i.test(method)) continue;
        if (typeof store[method] !== 'function' || store[method].length > 0) continue;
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
        stores: Array.from(discovered.values()).sort((a, b) => a.name.localeCompare(b.name)),
        storeServiceMethods: Array.from(storeMethods).sort()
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
