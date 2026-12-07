# DriveCentric Lead Deeplinks

Chrome extension (Manifest V3) that opens DriveCentric lead modals from `drivecentric://` links inside your active DriveCentric tab or installed Chrome PWA window.

Unofficial and unaffiliated with DriveCentric.

![DriveCentric Lead Deeplinks popup](docs/popup.png)

## Why this exists

DriveCentric has no per-lead URLs, no native deeplink support, and [no deeplink feature requests](https://drivecentric.canny.io/feature-requests?search=deeplink) on its Feedback/Roadmap board. Every lead opens inside an Angular modal within the signed-in SPA, so a Chrome extension invoking DriveCentric's modal opener is currently the only way for external tools (appointment boards, reporting apps, call logs) to jump straight to a lead.

Links carry only DriveCentric's opaque Customer UUID, so external apps never need to store or display customer PII.

> **Maintenance note:** Opening a lead relies on DriveCentric's internal Angular dialog service (`openCarousel` and `dialogService.openV2`). A DriveCentric frontend update can break these hooks. If leads stop opening after a DriveCentric release, inspect and patch [`extension/shared/drivecentric-main-opener.js`](extension/shared/drivecentric-main-opener.js).

## Architecture

```mermaid
flowchart LR
    WebApp["External Web App<br/>(drivecentric:// click)"] --> Interceptor["link-interceptor.js<br/>(trusted clicks only)"]
    NativeApp["Native macOS / Windows App<br/>(OS protocol handler)"] --> Launcher["launcher.html"]
    Popup["Extension Popup<br/>(paste or enter UUID)"] --> Worker["background.js<br/>(Service Worker)"]

    Interceptor --> Worker
    Launcher --> Worker

    Worker -->|"1. Match storeId (optional)<br/>2. Active tab / PWA window<br/>3. Fallback URL"| Opener["drivecentric-main-opener.js<br/>(MAIN world)"]
    Opener -->|"window.getAllAngularTestabilities()<br/>opener.openCarousel()"| Modal["DriveCentric Lead Modal"]
```

## Install

### Pre-packaged zip

1. Download [`releases/drivecentric-lead-deeplink-v0.1.3.zip`](releases/drivecentric-lead-deeplink-v0.1.3.zip) (or from [GitHub Releases](https://github.com/jelizarovas/drivecentric-lead-deeplink/releases)) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the unzipped folder.

### From source

1. Clone this repository.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and select `extension/`.

If your external web app was already open before loading the extension, refresh that tab once so Chrome attaches the click interceptor.

## Link formats

`storeId` is optional. Omit it to open in whichever store is signed in.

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

## Integrating into your app

### Web apps (no OS setup)

```html
<a href="drivecentric://lead/11111111-1111-4111-8111-111111111111">Open lead</a>
```

With an optional store guard:

```html
<a href="drivecentric://lead/11111111-1111-4111-8111-111111111111?storeId=22222222-2222-4222-8222-222222222222">
  Open lead
</a>
```

Or on any element:

```html
<button data-drivecentric-lead="11111111-1111-4111-8111-111111111111">Open lead</button>
```

### Native macOS apps

1. Copy the 32-character extension ID from `chrome://extensions`.
2. Run [`os-protocol/install-macos.sh`](os-protocol/install-macos.sh):

```bash
chmod +x os-protocol/install-macos.sh
./os-protocol/install-macos.sh YOUR_EXTENSION_ID
```

Pass a second argument if the extension lives in a non-default Chrome profile (for example, `"Profile 1"`). The script builds `~/Applications/DriveCentricLauncher.app` using built-in macOS `osascript` (no Python required) and registers `drivecentric://` with Launch Services.

### Native Windows apps

1. Open [`os-protocol/register-windows.reg`](os-protocol/register-windows.reg) and replace `YOUR_EXTENSION_ID` with the 32-character ID from `chrome://extensions`.
2. Double-click the `.reg` file to register `drivecentric://`.

## Finding `leadId` and `storeId`

- **`leadId` (`customerId`)**: DriveCentric's Customer UUID (UUID v4), not a deal ID or external lead ID.
- **`storeId` (`crmStoreId`)**: DriveCentric's Store GUID (`store.getStoreGuid()`). Optional. When present, the extension routes to an open tab for that store and refuses to open in a different store.

To read both values from a live session:

1. Open any lead modal or Smart List in DriveCentric.
2. Click **Export Lead IDs** (next to `⋮` in the Smart List header) to fetch all filtered leads via DriveCentric's native Angular `getData` service (no scrolling, scales to 30k+ leads) and download a CSV with per-row `storeGuid` and `drivecentric://` links. Click **`▾`** beside it to open the **Export Columns** modal to toggle, drag-reorder, and lock out PII fields (saved automatically).
3. Or open the extension popup, expand **Tools**, and use **Export visible lead IDs**, **Inspect open lead**, or **Read DriveCentric stores**.

## Popup behavior

- **Lead ID**: Paste or type a UUID or `drivecentric://` URL and press `Enter` or click **Open lead**. Paste fills only and never auto-opens.
- **Destination**: Shows the target DriveCentric PWA/tab, multi-tab list, or fallback tab.
- **Settings** (gear icon, `Esc` to close):
  - **Modal mode**: `Auto-close previous lead` (default — closes lead carousels only, never unrelated dialogs), `Stack new lead on top`, or `Require manual close first`.
  - **Fallback URL**: `https://` DriveCentric URL opened when no tab is running (default: `https://core.drivecentric.io/`).
  - **Store GUID guard**: Optional default `crmStoreId` when links omit one.
- **Recent activity**: Stores only lead UUIDs, status, timestamp, and origin (never query strings). Click any row to refill the input.

## Tests

Requires Node.js 20+:

```bash
node --test tests/popup.test.mjs
```

## License

[MIT](LICENSE)
