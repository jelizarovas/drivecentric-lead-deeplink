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
  let activeToastTimer = null;

  function dismissMiniToast() {
    if (activeToastTimer) {
      clearTimeout(activeToastTimer);
      activeToastTimer = null;
    }
    if (activeToastHost) {
      activeToastHost.remove();
      activeToastHost = null;
    }
  }

  function showMiniToast(text, isError = false) {
    dismissMiniToast();

    const host = document.createElement('div');
    Object.assign(host.style, {
      position: 'fixed',
      bottom: '20px',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: '2147483647'
    });
    const shadow = host.attachShadow({ mode: 'closed' });

    const toast = document.createElement('div');
    Object.assign(toast.style, {
      display: 'inline-flex',
      alignItems: 'center',
      gap: '10px',
      padding: '10px 12px 10px 16px',
      borderRadius: '10px',
      background: isError ? '#991b1b' : '#111827',
      color: '#f8fafc',
      fontFamily: "Roboto, 'Helvetica Neue', system-ui, sans-serif",
      fontSize: '13px',
      fontWeight: '500',
      boxShadow: '0 12px 32px rgba(0, 0, 0, 0.4)',
      border: 'none',
      transition: 'opacity 180ms ease'
    });

    const label = document.createElement('span');
    label.textContent = text;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = '✕';
    closeBtn.setAttribute('aria-label', 'Dismiss');
    Object.assign(closeBtn.style, {
      border: 'none',
      background: 'transparent',
      color: 'rgba(248, 250, 252, 0.78)',
      fontFamily: 'inherit',
      fontSize: '13px',
      cursor: 'pointer',
      padding: '2px 4px',
      lineHeight: '1'
    });
    closeBtn.addEventListener('click', () => dismissMiniToast());

    toast.append(label, closeBtn);
    shadow.appendChild(toast);
    (document.body || document.documentElement).appendChild(host);
    activeToastHost = host;

    let remaining = 2800;
    let startedAt = Date.now();
    const startTimer = () => {
      startedAt = Date.now();
      activeToastTimer = setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => {
          if (activeToastHost === host) dismissMiniToast();
        }, 200);
      }, remaining);
    };

    toast.addEventListener('mouseenter', () => {
      if (activeToastTimer) {
        clearTimeout(activeToastTimer);
        activeToastTimer = null;
        remaining = Math.max(800, remaining - (Date.now() - startedAt));
      }
    });
    toast.addEventListener('mouseleave', () => {
      if (!activeToastTimer && activeToastHost === host && toast.style.opacity !== '0') {
        startTimer();
      }
    });

    startTimer();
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
