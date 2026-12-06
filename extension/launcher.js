import { parseDriveCentricUrl } from './shared/deeplink-parser.js';

const statusEl = document.getElementById('status');
const errorEl = document.getElementById('error');

function extractLeadIdFromLocation() {
  const params = new URLSearchParams(window.location.search);
  const directStore = (params.get('storeId') || params.get('store') || params.get('crmStoreId') || '').trim();
  const directId = params.get('leadId') || params.get('lead') || params.get('id');
  if (directId && directId.trim()) {
    const leadId = directId.trim();
    const qs = directStore ? `?storeId=${encodeURIComponent(directStore)}` : '';
    return { leadId, storeId: directStore, url: `drivecentric://lead/${leadId}${qs}` };
  }

  const rawUrl = params.get('url') || params.get('deeplink');
  if (rawUrl) {
    const parsed = parseDriveCentricUrl(rawUrl);
    if (parsed) {
      return {
        leadId: parsed.leadId,
        storeId: parsed.storeId || directStore,
        url: parsed.raw
      };
    }
  }

  if (window.location.hash) {
    const hashVal = window.location.hash.replace(/^#\/?/, '');
    const parsed = parseDriveCentricUrl(hashVal) || parseDriveCentricUrl(`drivecentric://${hashVal}`);
    if (parsed) {
      return {
        leadId: parsed.leadId,
        storeId: parsed.storeId || directStore,
        url: parsed.raw
      };
    }
  }

  return null;
}

async function run() {
  const extracted = extractLeadIdFromLocation();
  if (!extracted) {
    statusEl.textContent = 'Missing leadId parameter.';
    errorEl.textContent =
      'Expected ?leadId=11111111-1111-4111-8111-111111111111 or ?url=drivecentric://lead/<uuid>';
    errorEl.hidden = false;
    return;
  }

  statusEl.textContent = `Opening lead ${extracted.leadId.slice(0, 8)} in DriveCentric...`;

  const response = await chrome.runtime.sendMessage({
    type: 'DC_HANDLE_DEEPLINK',
    leadId: extracted.leadId,
    storeId: extracted.storeId || '',
    url: extracted.url,
    source: 'launcher'
  });

  if (response?.ok) {
    statusEl.textContent = `Lead ${extracted.leadId.slice(0, 8)} opened. Closing launcher tab...`;
    setTimeout(() => window.close(), 250);
  } else {
    statusEl.textContent = 'Could not route deeplink.';
    errorEl.textContent = response?.error || 'Unknown error';
    errorEl.hidden = false;
  }
}

run().catch((err) => {
  statusEl.textContent = 'Launcher error.';
  errorEl.textContent = err?.message || String(err);
  errorEl.hidden = false;
});
