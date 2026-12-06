(() => {
  if (window.__dcBridgeInstalled) return;
  window.__dcBridgeInstalled = true;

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
    }, 3200);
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
