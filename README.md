# DriveCentric Lead Deeplinks

A Manifest V3 Chrome extension that adds `drivecentric://` deeplink support to open DriveCentric lead modals directly in your active DriveCentric browser tab or installed DriveCentric Chrome PWA window—using only an opaque Lead UUID (no customer PII required in external apps).

---

## How It Works

DriveCentric opens leads inside an Angular modal rather than navigating to a static URL. This extension bridges external apps to your signed-in DriveCentric session in three steps:

1. **Deeplink interception (`extension/content/link-interceptor.js`)**
   - Intercepts clicks on `drivecentric://...` links (or elements with `data-drivecentric-lead="<uuid>"`) inside any web app open in Chrome before the browser attempts an OS protocol handoff.
   - For native desktop apps outside Chrome, the extension also includes `launcher.html` and an optional Windows registry handler ([os-protocol/register-windows.reg](os-protocol/register-windows.reg)).
2. **Smart tab & PWA routing (`extension/background.js`)**
   - Searches all open DriveCentric tabs across both regular Chrome windows and installed Chrome PWA/App windows (`https://core.drivecentric.io/*`, `https://*.drivecentric.io/*`, `https://*.drivecentric.com/*`).
   - Prioritizes:
     1. Matching store tab (when a `storeId` is passed and multiple DriveCentric tabs are open)
     2. Active DriveCentric tab in the last-focused window
     3. Active installed DriveCentric PWA window
     4. Most recently accessed DriveCentric tab
   - Restores the window if minimized, focuses it, and activates the tab. If no DriveCentric tab is open, opens your configured Fallback URL.
3. **Native Angular modal opening (`extension/shared/drivecentric-main-opener.js`)**
   - Injects into the target DriveCentric tab's `MAIN` world (`frameIds: [0]`), discovers DriveCentric's Angular dialog service via `window.getAllAngularTestabilities()`, and invokes `opener.openCarousel({ index: 0, customerIds: [customerId], dealIds: [""] })`.
   - Works even if the lead is **not** currently rendered in the visible list.
   - Supports three modal modes in Settings: **Auto-close previous lead** (default), **Stack new lead on top**, or **Require manual close first**.

---

## Installation

### Option 1: Download Pre-Packaged Zip (Recommended for Managers)

1. Download [releases/drivecentric-lead-deeplink-v0.1.zip](releases/drivecentric-lead-deeplink-v0.1.zip) (or from the [GitHub Releases](https://github.com/jelizarovas/drivecentric-lead-deeplink/releases) page) and unzip it.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode** (top-right).
4. Click **Load unpacked** and select the unzipped folder.

### Option 2: From Source

1. Clone this repository.
2. Open `chrome://extensions` in Chrome, enable **Developer mode**, click **Load unpacked**, and select the `extension/` folder.

> **Note:** If you already had your external web app open before loading the extension, refresh that tab once so Chrome attaches the link interceptor.

---

## Supported Deeplink Formats

All of the following link formats are supported:

```text
drivecentric://lead/<leadId>
drivecentric://lead/<leadId>?storeId=<storeGuid>
drivecentric://lead/<leadId>?store=<storeGuid>
drivecentric://lead/<leadId>?crmStoreId=<storeGuid>
drivecentric://store/<storeGuid>/lead/<leadId>
drivecentric:/<leadId>
drivecentric://<leadId>
drivecentric:<leadId>
web+drivecentric://lead/<leadId>
```

For **native desktop apps** (outside Chrome), use the extension launcher URL (copyable from **Tools → Copy launcher URL** in the popup), or register [os-protocol/register-windows.reg](os-protocol/register-windows.reg):

```text
chrome-extension://<EXTENSION_ID>/launcher.html?leadId=<leadId>
chrome-extension://<EXTENSION_ID>/launcher.html?leadId=<leadId>&storeId=<storeGuid>
chrome-extension://<EXTENSION_ID>/launcher.html?url=drivecentric://lead/<leadId>
```

---

## Incorporating Deeplinks Into Your App

### Web App (Zero OS Setup)

Render standard `<a>` tags with your DriveCentric customer/lead UUID:

```html
<a href="drivecentric://lead/11111111-1111-4111-8111-111111111111">
  Open Lead
</a>
```

With an optional store GUID guard (recommended for multi-store groups):

```html
<a href="drivecentric://lead/11111111-1111-4111-8111-111111111111?storeId=22222222-2222-4222-8222-222222222222">
  Open Lead
</a>
```

Or attach `data-drivecentric-lead` to any clickable element:

```html
<button data-drivecentric-lead="11111111-1111-4111-8111-111111111111">
  View in DriveCentric
</button>
```

### Native Desktop App (macOS)

If your manager uses a native macOS app (outside Chrome) that opens `drivecentric://` links:

1. Find the extension ID in `chrome://extensions`.
2. Run the macOS protocol installer script in Terminal:
   ```bash
   chmod +x os-protocol/install-macos.sh
   ./os-protocol/install-macos.sh YOUR_EXTENSION_ID
   ```
3. This creates `~/Applications/DriveCentricLauncher.app` and registers the `drivecentric://` URL scheme with macOS Launch Services. Clicking `drivecentric://lead/<leadId>` from any macOS app routes through Chrome's `launcher.html`, focuses the active DriveCentric window/PWA, opens the lead modal, and auto-closes the launcher tab.

### Native Desktop App (Windows)

1. Open [os-protocol/register-windows.reg](os-protocol/register-windows.reg) and replace `YOUR_EXTENSION_ID` with the extension ID shown in `chrome://extensions`.
2. Double-click the `.reg` file to register `drivecentric://` on Windows.
3. Open `drivecentric://lead/<leadId>` from any desktop app; Chrome routes it through `launcher.html`, focuses your active DriveCentric window, opens the lead modal, and closes the launcher tab automatically.

---

## How to Obtain `leadId` (`customerId`) and `storeId` (`crmStoreId`)

### 1. Using the Extension's Built-In Inspector (Quickest)

1. Open your signed-in DriveCentric tab or installed PWA window.
2. Open any lead modal in DriveCentric.
3. Click the **DriveCentric Lead Deeplinks** toolbar icon → expand **Tools**:
   - **Inspect open lead** — Reads and displays the exact `customerId` (the UUID expected by `drivecentric://lead/<leadId>`) and `crmStoreId` (the active store's GUID).
   - **Read DriveCentric stores** — Queries DriveCentric's Angular store service for the active store GUID and any accessible store GUIDs (with a **Copy JSON** button).

### 2. From Your Backend / CRM Integration

- **`leadId` (`customerId`)**: This is DriveCentric's Customer UUID (standard UUID v4, e.g. `11111111-1111-4111-8111-111111111111`). If your appointment/reporting system syncs from DriveCentric webhooks, API, or ADF/CRM exports, store the DriveCentric **Customer GUID** (not the deal ID or external lead ID). You can verify any UUID in seconds using **Tools → Inspect open lead**.
- **`storeId` (`crmStoreId`)**: DriveCentric's Store GUID (`store.getStoreGuid()`). Optional in deeplinks—if omitted, the extension opens the lead in whichever store is currently signed in. If provided, the extension matches an open tab for that store and refuses to open in the wrong store.

---

## Using the Extension Popup

- **Lead ID row:** Type or paste a UUID or `drivecentric://` URL and press `Enter` or click **Open lead**. Paste only fills the field (never auto-navigates).
- **Destination row:** Shows whether the lead will open in your installed DriveCentric **PWA**, a browser tab, multiple tabs (expandable), or a new fallback tab.
- **Settings (gear icon, `Esc` to close):**
  - **When another lead modal is open:** `Auto-close previous lead` (default), `Stack new lead on top`, or `Require manual close first`.
  - **Fallback URL:** URL opened if no DriveCentric tab/PWA is currently open (defaults to `https://core.drivecentric.io/`).
  - **Store GUID guard:** Optional default `crmStoreId` applied when a deeplink doesn't specify one.
- **Recent activity:** Collapsed by default; click any recent UUID to refill the Lead ID input.

---

## Privacy & PII Note

This extension is designed so secondary apps (appointment boards, manager dashboards, call logs) never need to store or display customer PII. Only an opaque DriveCentric UUID is passed in the link, and all customer data stays inside your authenticated DriveCentric session.

---

## Development & Tests

Run the popup contract and parser tests (requires Node.js 20+):

```bash
node --test tests/popup.test.mjs
```

---

## License

[MIT](LICENSE)
