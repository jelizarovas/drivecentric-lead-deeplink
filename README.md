# DriveCentric Lead Deeplinks

An unofficial, unaffiliated Manifest V3 Chrome extension that adds `drivecentric://` deeplink support to open DriveCentric lead modals directly in your active DriveCentric browser tab or installed DriveCentric Chrome PWA window—using only an opaque Lead UUID (no customer PII required in external apps).

---

## Why This Exists

DriveCentric does **not** have direct lead URLs that external apps can open—every lead opens inside an in-app Angular modal rather than a shareable route. Because of that, a browser extension that intercepts `drivecentric://` links and invokes DriveCentric's modal opener inside your already-authenticated session is the only way for external tools (appointment history boards, manager dashboards, call logs) to jump straight to a lead from just a Lead ID, without duplicating customer PII outside the CRM.

> **Maintenance note:** Because this extension hooks into DriveCentric's internal Angular dialog service (`openCarousel` / `dialogService.openV2`) rather than a public API, a future DriveCentric frontend release could rename or change those internals. If opening leads stops working after a DriveCentric update, check `extension/shared/drivecentric-main-opener.js` and patch for the new release.

---

## How It Works

DriveCentric opens leads inside an Angular modal rather than navigating to a static URL. This extension bridges external apps to your signed-in DriveCentric session in three steps:

1. **Deeplink interception (`extension/content/link-interceptor.js`)**
   - Intercepts trusted user clicks on `drivecentric://...` links (or elements with `data-drivecentric-lead="<uuid>"`) inside any web app open in Chrome before the browser attempts an OS protocol handoff.
   - For native desktop apps outside Chrome, the extension also includes `launcher.html` plus optional OS protocol handlers for macOS ([os-protocol/install-macos.sh](os-protocol/install-macos.sh)) and Windows ([os-protocol/register-windows.reg](os-protocol/register-windows.reg)).
2. **Smart tab & PWA routing (`extension/background.js`)**
   - Searches all open DriveCentric tabs across both regular Chrome windows and installed Chrome PWA windows (`https://core.drivecentric.io/*`, `https://*.drivecentric.io/*`, `https://*.drivecentric.com/*`).
   - Prioritizes:
     1. Matching store tab (when an optional `storeId` is passed and multiple DriveCentric tabs are open)
     2. Active DriveCentric tab in the last-focused window
     3. Active installed DriveCentric PWA window
     4. Most recently accessed DriveCentric tab
   - Restores the window if minimized, focuses it, and activates the tab. If no DriveCentric tab is open, opens your configured Fallback URL and waits for Angular to initialize.
3. **Native Angular modal opening (`extension/shared/drivecentric-main-opener.js`)**
   - Injects into the target DriveCentric tab's `MAIN` world (`frameIds: [0]`), discovers DriveCentric's Angular dialog service via `window.getAllAngularTestabilities()`, and invokes `opener.openCarousel({ index: 0, customerIds: [customerId], dealIds: [""] })`.
   - Works even if the lead is **not** currently rendered in the visible list.
   - Supports three modal modes in Settings: **Auto-close previous lead** (default — only closes lead carousels, never unrelated dialogs), **Stack new lead on top**, or **Require manual close first**.

> **Note:** This extension relies on DriveCentric's internal Angular dialog service rather than a public API and is not affiliated with DriveCentric.

---

## Installation

### Option 1: Download Pre-Packaged Zip (Recommended)

1. Download [releases/drivecentric-lead-deeplink-v0.1.1.zip](releases/drivecentric-lead-deeplink-v0.1.1.zip) (or from the [GitHub Releases](https://github.com/jelizarovas/drivecentric-lead-deeplink/releases) page) and unzip it.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode** (top-right).
4. Click **Load unpacked** and select the unzipped folder.

### Option 2: From Source

1. Clone this repository.
2. Open `chrome://extensions` in Chrome, enable **Developer mode**, click **Load unpacked**, and select the `extension/` folder.

> **Note:** If you already had your external web app open before loading the extension, refresh that tab once so Chrome attaches the link interceptor.

---

## Supported Deeplink Formats

`storeId` is completely optional and can be omitted. All of the following link formats are supported:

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

For **native desktop apps** (outside Chrome), use the OS protocol handlers below, which launch:

```text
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

With an optional store GUID guard (for multi-store setups):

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

If you use a native macOS app (outside Chrome) that opens `drivecentric://` links:

1. Find the 32-character extension ID in `chrome://extensions`.
2. Download [os-protocol/install-macos.sh](os-protocol/install-macos.sh) (also included inside the repo) and run it in Terminal:
   ```bash
   chmod +x os-protocol/install-macos.sh
   ./os-protocol/install-macos.sh YOUR_EXTENSION_ID
   ```
   If the extension is installed in a secondary Chrome profile, pass the profile folder name as a second argument (e.g. `"Profile 1"`).
3. This builds `~/Applications/DriveCentricLauncher.app` (zero Python dependency—uses built-in macOS `osascript`) and registers the `drivecentric://` URL scheme with Launch Services.

### Native Desktop App (Windows)

1. Open [os-protocol/register-windows.reg](os-protocol/register-windows.reg) and replace `YOUR_EXTENSION_ID` with the 32-character ID shown in `chrome://extensions`.
2. Double-click the `.reg` file to register `drivecentric://` on Windows.

---

## How to Obtain `leadId` (`customerId`) and `storeId` (`crmStoreId`)

### 1. Using the Extension's Built-In Inspector (Quickest)

1. Open your signed-in DriveCentric tab or installed PWA window.
2. Open any lead modal in DriveCentric.
3. Click the **DriveCentric Lead Deeplinks** toolbar icon → expand **Tools**:
   - **Inspect open lead** — Reads and displays the exact `customerId` (the UUID expected by `drivecentric://lead/<leadId>`) and `crmStoreId` (the active store's GUID).
   - **Read DriveCentric stores** — Queries DriveCentric's Angular store service for the active store GUID and any accessible store GUIDs (with a **Copy JSON** button).

### 2. From Your Backend / CRM Integration

- **`leadId` (`customerId`)**: DriveCentric's Customer UUID (standard UUID v4, e.g. `11111111-1111-4111-8111-111111111111`). If your appointment or reporting system syncs from DriveCentric, store the DriveCentric **Customer GUID** (not a deal ID or external lead ID). You can verify any UUID using **Tools → Inspect open lead**.
- **`storeId` (`crmStoreId`)**: DriveCentric's Store GUID (`store.getStoreGuid()`). **Completely optional**—when omitted, the extension opens the lead in whichever store is currently signed in. When provided, the extension matches an open tab for that store and refuses to open in the wrong store.

---

## Using the Extension Popup

- **Lead ID row:** Type or paste a UUID or `drivecentric://` URL and press `Enter` or click **Open lead**. Paste only fills the field (never auto-navigates).
- **Destination row:** Shows whether the lead will open in your installed DriveCentric **PWA**, a browser tab, multiple tabs (expandable), or a new fallback tab.
- **Settings (gear icon, `Esc` to close):**
  - **When another lead modal is open:** `Auto-close previous lead` (default), `Stack new lead on top`, or `Require manual close first`.
  - **Fallback URL:** `https://` DriveCentric URL opened if no DriveCentric tab/PWA is currently open (defaults to `https://core.drivecentric.io/`).
  - **Store GUID guard:** Optional default `crmStoreId` applied when a deeplink doesn't specify one.
- **Recent activity:** Collapsed by default; stores only lead UUIDs, status, timestamp, and origin (never query strings). Click any recent UUID to refill the Lead ID input.

---

## Privacy & PII Note

This extension is designed so secondary apps (appointment boards, dashboards, call logs) do not need to store or display direct customer PII. Only an opaque DriveCentric UUID is passed in the link, and all customer data stays inside your authenticated DriveCentric session.

---

## Development & Tests

Run the test suite (requires Node.js 20+):

```bash
node --test tests/popup.test.mjs
```

---

## License

[MIT](LICENSE)
