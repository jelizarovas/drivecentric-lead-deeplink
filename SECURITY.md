# Security & Privacy Architecture

This document describes the permission model, IPC trust boundaries, data handling, outbound network policy, and Chrome Enterprise configuration for **DriveCentric Lead Deeplinks**.

## Permissions & Least Privilege

- **`storage`:** Stores user preferences (`chrome.storage.local`), ephemeral recent activity (`chrome.storage.session`), and optional IT-managed policy (`chrome.storage.managed`).
- **`scripting`:** Injects DriveCentric `MAIN`-world modal/export helpers strictly into verified DriveCentric top-level tabs (`frameIds: [0]`).
- **No `"tabs"` permission:** Tab discovery uses `chrome.tabs.query({ url: [...] })` scoped solely to DriveCentric `host_permissions` (`https://core.drivecentric.io/*`, `https://*.drivecentric.io/*`, `https://*.drivecentric.com/*`).
- **Deeplink click interceptor (`link-interceptor.js`):** Runs on `https://*/*` and `http://*/*` (no `file://`) so internal apps on production HTTPS domains as well as development origins (`localhost`, Tailscale `100.x.x.x` / `*.ts.net`, and LAN IPs) work out of the box. Requires `event.isTrusted`, renders toasts inside a **closed Shadow DOM**, and can be restricted to exact origins via `allowedLinkOrigins` in `chrome.storage.managed` or Chrome's `ExtensionSettings` (`runtime_allowed_hosts`).
- **Explicit CSP:** `script-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none';` on all extension pages. No `web_accessible_resources`.

## 3-Tier IPC Trust Model (`extension/background.js`)

Every `chrome.runtime.onMessage` call must match `sender.id === chrome.runtime.id` and is authorized by sender tier:

1. **Tier 1 — Extension Popup (`/popup.html`, top frame only):** `DC_GET_STATUS`, `DC_SAVE_SETTINGS`, `DC_FOCUS_TAB` (also validates target tab is a DriveCentric URL), `DC_GET_CURRENT_TARGET`, `DC_LIST_STORES`, `DC_LIST_VISIBLE_LEADS`, `DC_CHECK_UPDATE`.
2. **Tier 2 — DriveCentric Top-Level Tab (`frameId === 0` + DriveCentric HTTPS URL):** `DC_EXPORT_ALL_PAGE_LEADS`, `DC_DETECT_ACTIVE_FIELDS` (always scoped to `sender.tab.id`; blocked if `disableExport` policy is enabled).
3. **Tier 3 — Deeplink Navigation (`DC_HANDLE_DEEPLINK`):** Allowed from popup, `launcher.html`, or permitted HTTP(S) content scripts. `source` is derived strictly from `sender.url` (never `message.source`). Third-party web origins receive generic error messages so host pages cannot probe CRM state or brute-force `storeId`.

## Zero-PII & Export Controls

- **Permanent PII lock:** Customer PII fields (names, emails, phones, DOB, street addresses, free-text notes) are blocked in the UI, storage normalization, `PII_KEYS`, and an explicit `ALLOWED_EXPORT_KEYS` allowlist in `extension/shared/drivecentric-main-opener.js`.
- **Trusted user clicks only:** Export and column-picker buttons enforce `e.isTrusted`.
- **CSV safety:** Neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`, `|`), strips `.NET` `0001-01-01T` empty-date sentinels, and never silently overwrites the OS clipboard.
- **Ephemeral activity logs:** Recent deeplink activity is stored in `chrome.storage.session` (memory-only, trusted extension contexts only, cleared on browser exit) and records only UUIDs, status, timestamp, and origin.
- **No dynamic method probing:** Store discovery invokes only an explicit allowlist of read-only getters.

## Outbound Network Policy

- **CRM data:** Never leaves the browser. Smart List exports call DriveCentric's own signed-in Angular services directly inside the tab and save a local CSV file.
- **GitHub release check:** Optional read-only `GET` (`credentials: 'omit'`) to `https://api.github.com/repos/jelizarovas/drivecentric-lead-deeplink/releases/latest` (6-hour cache). Only runs for unpacked development installs when **Check for GitHub updates** is enabled; automatically disabled for Chrome Web Store / enterprise-deployed installs or when `checkForUpdates: false` is set by policy. Links only to verified `https://github.com/jelizarovas/drivecentric-lead-deeplink/releases/...` pages.

## Chrome Enterprise Managed Policy (`extension/managed_schema.json`)

IT administrators can lock settings via Google Admin Console, Intune, or Jamf using `chrome.storage.managed`:

| Policy Key | Type | Effect |
| --- | --- | --- |
| `fallbackUrl` | `string` | Locks DriveCentric fallback HTTPS URL |
| `crmStoreId` | `string` | Locks default Store GUID (UUID) guard |
| `modalBehavior` | `"auto-close" \| "stack" \| "block"` | Locks modal handling mode |
| `checkForUpdates` | `boolean` | Enables/disables GitHub update check |
| `disableExport` | `boolean` | Disables Smart List CSV export & field scanning |
| `allowedLinkOrigins` | `string[]` | Restricts web deeplink senders to exact origins or wildcards (e.g. `https://app.company.com`, `http://localhost:*`, `https://*.ts.net`, `http://100.*:*`) |

## OS Protocol Handlers

- **macOS (`os-protocol/install-macos.sh`):** Validates 32-char extension ID and `CHROME_PROFILE_DIR` (`^[A-Za-z0-9 ._()-]{1,64}$`), shell-quotes profile arguments via AppleScript `quoted form of`, and rejects URLs that do not start with `drivecentric:`.
- **Windows (`os-protocol/register-windows.reg`):** Uses Chrome's `--single-argument` flag directly before the URL so `%1` cannot inject CLI flags. `launcher.js` pre-validates UUIDs before messaging `background.js`.
