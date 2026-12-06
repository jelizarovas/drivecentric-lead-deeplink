(() => {
  if (window.__dcDeeplinkInterceptorInstalled) return;
  window.__dcDeeplinkInterceptorInstalled = true;
  document.documentElement.dataset.dcDeeplinkExtension = 'active';
  window.dispatchEvent(new CustomEvent('dc-deeplink-extension-ready'));

  function parseDriveCentricUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return null;
    const trimmed = rawUrl.trim();
    const schemeMatch = trimmed.match(/^(?:web\+)?drivecentric:(.*)$/i);
    if (!schemeMatch) return null;

    let rest = schemeMatch[1].trim();
    if (!rest) return null;

    let storeId = '';
    let leadIdFromQuery = '';

    const hashIndex = rest.indexOf('#');
    if (hashIndex !== -1) {
      rest = rest.slice(0, hashIndex);
    }

    const queryIndex = rest.indexOf('?');
    if (queryIndex !== -1) {
      const params = new URLSearchParams(rest.slice(queryIndex + 1));
      leadIdFromQuery = (params.get('leadId') || params.get('lead') || params.get('id') || '').trim();
      storeId = (params.get('storeId') || params.get('store') || params.get('crmStoreId') || '').trim();
      rest = rest.slice(0, queryIndex);
    }

    if (leadIdFromQuery) {
      return {
        leadId: decodeURIComponent(leadIdFromQuery),
        storeId: storeId ? decodeURIComponent(storeId) : '',
        raw: trimmed
      };
    }

    const cleaned = rest.replace(/^\/+/, '').replace(/\/+$/, '');
    if (!cleaned) return null;

    const segments = cleaned.split('/').filter(Boolean);
    if (segments.length === 0) return null;

    const first = segments[0].toLowerCase();
    if ((first === 'store' || first === 'stores') && segments.length >= 4) {
      const third = segments[2].toLowerCase();
      if (third === 'lead' || third === 'leads' || third === 'customer') {
        return {
          leadId: decodeURIComponent(segments[3]),
          storeId: storeId || decodeURIComponent(segments[1]),
          raw: trimmed
        };
      }
    }

    if ((first === 'lead' || first === 'leads' || first === 'open' || first === 'customer') && segments.length >= 2) {
      return {
        leadId: decodeURIComponent(segments[1]),
        storeId: storeId ? decodeURIComponent(storeId) : '',
        raw: trimmed
      };
    }

    return {
      leadId: decodeURIComponent(segments[0]),
      storeId: storeId ? decodeURIComponent(storeId) : '',
      raw: trimmed
    };
  }

  function showMiniToast(text, isError = false) {
    const existing = document.getElementById('dc-deeplink-source-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.id = 'dc-deeplink-source-toast';
    toast.textContent = text;
    Object.assign(toast.style, {
      position: 'fixed',
      bottom: '18px',
      right: '18px',
      zIndex: '2147483647',
      padding: '10px 14px',
      borderRadius: '10px',
      background: isError ? '#991b1b' : '#0f172a',
      color: '#f8fafc',
      fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
      fontSize: '13px',
      fontWeight: '500',
      boxShadow: '0 10px 25px rgba(0, 0, 0, 0.25)',
      border: '1px solid rgba(255, 255, 255, 0.14)',
      pointerEvents: 'none',
      transition: 'opacity 180ms ease'
    });

    (document.body || document.documentElement).appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 220);
    }, 2400);
  }

  function findDeeplinkFromEvent(event) {
    const path = event.composedPath ? event.composedPath() : [];
    for (const node of path) {
      if (!(node instanceof Element)) continue;

      if (node.tagName === 'A') {
        const href = node.getAttribute('href');
        if (href && /^(?:web\+)?drivecentric:/i.test(href.trim())) {
          return href.trim();
        }
      }

      const dataLink = node.getAttribute('data-drivecentric-lead') || node.getAttribute('data-dc-lead');
      if (dataLink) {
        return `drivecentric://lead/${encodeURIComponent(dataLink.trim())}`;
      }
    }
    return null;
  }

  // Capture-phase click listener prevents Chrome from trying to hand off drivecentric: to the OS.
  document.addEventListener(
    'click',
    (event) => {
      if (event.defaultPrevented || event.button !== 0) return;

      const rawUrl = findDeeplinkFromEvent(event);
      if (!rawUrl) return;

      const parsed = parseDriveCentricUrl(rawUrl);
      if (!parsed) return;

      event.preventDefault();
      event.stopPropagation();

      showMiniToast(`Opening DriveCentric lead ${parsed.leadId}...`);

      try {
        chrome.runtime.sendMessage(
          {
            type: 'DC_HANDLE_DEEPLINK',
            leadId: parsed.leadId,
            storeId: parsed.storeId || '',
            url: parsed.raw,
            source: window.location.href
          },
          (response) => {
            if (chrome.runtime.lastError) {
              showMiniToast(`Extension error: ${chrome.runtime.lastError.message}`, true);
              return;
            }
            if (!response?.ok) {
              showMiniToast(response?.error || 'Failed to open DriveCentric lead.', true);
            }
          }
        );
      } catch (err) {
        showMiniToast(`Failed to send deeplink: ${err?.message || err}`, true);
      }
    },
    true
  );
})();
