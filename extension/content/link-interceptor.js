(() => {
  if (window.__dcDeeplinkInterceptorInstalled) return;
  window.__dcDeeplinkInterceptorInstalled = true;

  function safeDecode(value) {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }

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
        leadId: leadIdFromQuery,
        storeId,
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
          leadId: safeDecode(segments[3]),
          storeId: storeId || safeDecode(segments[1]),
          raw: trimmed
        };
      }
    }

    if ((first === 'lead' || first === 'leads' || first === 'open' || first === 'customer') && segments.length >= 2) {
      return {
        leadId: safeDecode(segments[1]),
        storeId,
        raw: trimmed
      };
    }

    return {
      leadId: safeDecode(segments[0]),
      storeId,
      raw: trimmed
    };
  }

  let activeToastHost = null;

  function showMiniToast(text, isError = false) {
    if (activeToastHost) {
      activeToastHost.remove();
      activeToastHost = null;
    }

    const host = document.createElement('div');
    Object.assign(host.style, {
      position: 'fixed',
      bottom: '18px',
      right: '18px',
      zIndex: '2147483647',
      pointerEvents: 'none'
    });
    const shadow = host.attachShadow({ mode: 'closed' });

    const toast = document.createElement('div');
    toast.textContent = text;
    Object.assign(toast.style, {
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

    shadow.appendChild(toast);
    (document.body || document.documentElement).appendChild(host);
    activeToastHost = host;
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => {
        host.remove();
        if (activeToastHost === host) activeToastHost = null;
      }, 220);
    }, 2400);
  }

  function findDeeplinkFromEvent(event) {
    if (event.target instanceof Element) {
      const match = event.target.closest(
        'a[href^="drivecentric:" i], a[href^="web+drivecentric:" i], [data-drivecentric-lead], [data-dc-lead]'
      );
      if (match) {
        if (match.tagName === 'A') {
          const href = match.getAttribute('href');
          if (href) return href.trim();
        }
        const dataLink = match.getAttribute('data-drivecentric-lead') || match.getAttribute('data-dc-lead');
        if (dataLink) return `drivecentric://lead/${encodeURIComponent(dataLink.trim())}`;
      }
      if (!event.target.shadowRoot && !(event.target.getRootNode?.() instanceof ShadowRoot)) {
        return null;
      }
    }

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

  // Capture-phase click listener prevents Chrome from handing drivecentric: to the OS.
  // Require event.isTrusted so web pages cannot trigger CRM actions via synthetic clicks.
  document.addEventListener(
    'click',
    (event) => {
      if (!event.isTrusted || event.defaultPrevented || event.button !== 0) return;

      const rawUrl = findDeeplinkFromEvent(event);
      if (!rawUrl) return;

      const parsed = parseDriveCentricUrl(rawUrl);
      if (!parsed) return;

      event.preventDefault();
      event.stopPropagation();

      showMiniToast(`Opening DriveCentric lead ${parsed.leadId.slice(0, 8)}...`);

      try {
        chrome.runtime.sendMessage(
          {
            type: 'DC_HANDLE_DEEPLINK',
            leadId: parsed.leadId,
            storeId: parsed.storeId || '',
            url: parsed.raw,
            source: window.location.origin || 'web'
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
