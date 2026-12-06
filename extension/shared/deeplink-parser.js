/**
 * Parses DriveCentric deeplink URLs into a normalized { leadId, storeId, raw } object.
 *
 * Supported formats:
 *  - drivecentric://lead/<leadId>
 *  - drivecentric://lead/<leadId>?storeId=<storeGuid>
 *  - drivecentric://lead/<leadId>?store=<storeGuid>
 *  - drivecentric://lead/<leadId>?crmStoreId=<storeGuid>
 *  - drivecentric://store/<storeGuid>/lead/<leadId>
 *  - drivecentric://leads/<leadId>
 *  - drivecentric://<leadId>
 *  - drivecentric:/<leadId>
 *  - drivecentric:<leadId>
 *  - drivecentric://open?leadId=<leadId>&storeId=<storeGuid>
 *  - web+drivecentric://lead/<leadId>?storeId=<storeGuid>
 */
export function parseDriveCentricUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();

  const schemeMatch = trimmed.match(/^(?:web\+)?drivecentric:(.*)$/i);
  if (!schemeMatch) return null;

  let rest = schemeMatch[1].trim();
  if (!rest) return null;

  let storeId = '';
  let leadIdFromQuery = '';

  // Strip hash fragment first
  const hashIndex = rest.indexOf('#');
  if (hashIndex !== -1) {
    rest = rest.slice(0, hashIndex);
  }

  // Extract query parameters (?leadId=...&storeId=...)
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

  // Strip leading/trailing slashes
  const cleaned = rest.replace(/^\/+/, '').replace(/\/+$/, '');
  if (!cleaned) return null;

  const segments = cleaned.split('/').filter(Boolean);
  if (segments.length === 0) return null;

  const first = segments[0].toLowerCase();

  // Handle drivecentric://store/<storeGuid>/lead/<leadId>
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

  // Handle drivecentric://lead/<id>, drivecentric://leads/<id>, drivecentric://open/<id>
  if ((first === 'lead' || first === 'leads' || first === 'open' || first === 'customer') && segments.length >= 2) {
    return {
      leadId: decodeURIComponent(segments[1]),
      storeId: storeId ? decodeURIComponent(storeId) : '',
      raw: trimmed
    };
  }

  // Handle drivecentric://<id> or drivecentric:/<id> or drivecentric:<id>
  return {
    leadId: decodeURIComponent(segments[0]),
    storeId: storeId ? decodeURIComponent(storeId) : '',
    raw: trimmed
  };
}
