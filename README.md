# DriveCentric Lead Deeplinks

Chrome extension (Manifest V3) that opens DriveCentric lead modals from `drivecentric://` links in your active DriveCentric tab or installed Chrome PWA window — plus opt-in workflow tools for **Stage & Last Attempt filtering**, **1-click Filter Presets**, and **zero-PII Smart List CSV exports**.

Unofficial and unaffiliated with DriveCentric.

![DriveCentric Lead Deeplinks popup](docs/popup.png)

## What you can do with it

DriveCentric has no per-lead URLs, no native way to exclude dead/sold leads from a Smart List, no Last Attempt filter, and no saved filter presets. This extension fills those gaps directly inside your signed-in session:

![DriveCentric Leads filters and presets workflow](docs/filters-workflow.svg)

- **Switch between lead buddies in one click (Filter Presets):** Save your exact filter combos on **Leads** and **Appointments** — per rep, source, store, or workflow. Switch from your own queue to a lead buddy's queue in one click instead of rebuilding 4–5 filters every time.
- **Filter out inactive leads (Stage Filter):** DriveCentric's native filters don't let you exclude stages. Exclude **Dead**, **Delivered**, **Sold**, or **Snoozed** right from **+ Add Filter** on Leads so only active buyers stay in your table, Lead Carousel, and CSV exports.
- **Shrink your list as you contact customers (Last Attempt Filter):** Set **Last Attempt → Older than → Today** (`Before today`) on Leads. Every time you call, text, or email a customer, they drop off your list until tomorrow — so you actually see your queue shrink as you work through the day. Also supports **Within last → Today**, `24h`, `3d`, `7d`, `14d`, `30d`, custom hours/days, and **Never attempted**.
- **Open any lead from external tools (`drivecentric://`):** Jump straight to a customer modal from appointment boards, reporting apps, call logs, or spreadsheets using only DriveCentric's opaque Customer UUID (no customer PII in URLs). Links with `?storeId=` automatically switch stores when needed, with guards against unsaved-work modals.
- **Export Smart Lists with `customerId` & deeplinks:** Download full paginated CSVs from Leads or Appointments with a strict zero-PII lock and drag-and-drop column ordering.

> **Maintenance note:** In-page features use DriveCentric's internal Angular services (`openCarousel`, `dialogService.openV2`, `smartListService`, `pipelineViewFilters`, and `appointmentFiltersService`). A DriveCentric frontend update can break these hooks. If something stops working after a DriveCentric release, inspect and patch [`extension/shared/drivecentric-main-opener.js`](extension/shared/drivecentric-main-opener.js).

## Opt-in tools (disabled by default)

![Extension popup DriveCentric Tools toggles](docs/popup-tools.svg)

On a fresh install, **all three in-page DriveCentric tools are off by default**. Out of the box, the extension touches zero DriveCentric UI and only handles `drivecentric://` deeplinks.

Open the extension popup and expand **Tools** to turn on only what you want:

| Tool | Default | Where it runs | What it adds |
| --- | --- | --- | --- |
| **Smart List Export** | Off | Leads & Appointments | Native `Export \| ▾` split button and drag-and-drop **Export Columns** modal |
| **Stage & Attempt Filters** | Off | Leads | **Stage** and **Last Attempt** options inside `+ Add Filter` |
| **Filter Presets** | Off | Leads & Appointments | **Presets ▾** menu to save, apply, reorder, and edit filter presets |

- Toggle states sync across Chrome profiles via `chrome.storage.sync` (with local fallback).
- Turning a tool off immediately removes its UI and tears down its page hooks.
- IT admins can enforce or lock any tool (or lock a store GUID) using Chrome Managed Policy — see [`extension/managed_schema.json`](extension/managed_schema.json).

## Leads & Appointments Filters

### Stage Filter (Leads)

Open **+ Add Filter → Stage** to choose which deal stages stay visible (`Lead`, `Engaged`, `Snoozed`, `Visit`, `Appraisal`, `Proposal`, `Sold`, `Delivered`, `Dead`, `No Stage`).

- Filters at DriveCentric's data layer (`smartListService.getSmartListDetails`) and backfills pages automatically so you don't get half-empty scroll pages.
- Updates the header count prefix (`matched / total`) and carries through into the Lead Carousel and Smart List CSV exports.
- Clicking DriveCentric's native **Clear All** clears Stage and Last Attempt filters alongside native filters.

### Last Attempt Filter (Leads)

Open **+ Add Filter → Last Attempt** to filter leads by their `latestAttempt` timestamp:

- **Older than → Today (`Before today`):** Hides everyone you've already contacted since `12:00 AM` local time today. Check **Include never attempted** to keep brand-new untouched leads in the same queue.
- **Within last → Today (`Today`):** Shows everyone you've attempted contact with today.
- **Rolling windows:** Quick chips (`24h`, `3d`, `7d`, `14d`, `30d`) or any custom number of hours/days.
- **Never:** Shows only leads with no recorded attempt yet.

### Filter Presets (Leads & Appointments)

Click **Presets ▾** in the Smart List header to save your current filters (including Stage and Last Attempt on Leads):

- **Smart rolling dates:** Keep a preset's exact date range or switch it to a rolling window (`Today`, `Yesterday`, `This Week`, `This Month`, `Last 7/14/30/60 days`, `Last N days`, or `Last N months`). When saved with **Last Attempt → Before today**, midnight rolls forward automatically every morning.
- **Inline Edit Preset:** Click the pencil icon in **Manage Presets** to edit any saved preset without rebuilding it on the page — click any filter row to open a native dropdown (with full dealership user roster from `allUsers`), click **`+`** to add a filter, **`✕`** to remove one, or **Use current** to snapshot the page's active filters.
- **Manage Presets:** Drag to reorder presets, toggle eye visibility in the quick menu, or delete presets. Changes save automatically.

*Note: DriveCentric's Appointments API does not include lead deal stages or last-attempt timestamps, so Stage and Last Attempt filters are Leads-only. Appointments supports Filter Presets and Smart List Export.*

## Architecture

```mermaid
flowchart LR
    WebApp["External Web App<br/>(drivecentric:// click)"] --> Interceptor["link-interceptor.js<br/>(trusted clicks only)"]
    NativeApp["Native macOS / Windows App<br/>(OS protocol handler)"] --> Launcher["launcher.html"]
    Popup["Extension Popup<br/>(UUID input + Tools toggles)"] --> Worker["background.js<br/>(Service Worker)"]
    Bridge["drivecentric-bridge.js<br/>(opt-in UI on Leads/Appts)"] --> Worker

    Interceptor --> Worker
    Launcher --> Worker

    Worker -->|"1. Match / auto-switch storeId<br/>2. Active tab / PWA window<br/>3. Fallback URL"| Opener["drivecentric-main-opener.js<br/>(MAIN world)"]
    Opener -->|"Angular testabilities<br/>openCarousel / SmartList / NgRx"| CRM["DriveCentric SPA"]
```

## Install

### Pre-packaged zip (recommended)

1. Download the latest `drivecentric-lead-deeplink-v*.zip` from [GitHub Releases](https://github.com/jelizarovas/drivecentric-lead-deeplink/releases/latest) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the unzipped folder.

### From source

1. Clone this repository.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and select `extension/`.

If DriveCentric or your external web app was already open before loading the extension, refresh those tabs once.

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

When `storeId` is present and differs from the active store, the extension checks whether the target store is selectable in your account, verifies no unsaved-work modal is open, switches stores, and opens the lead.

## Integrating into your app

### Web apps (no OS setup)

```html
<a href="drivecentric://lead/11111111-1111-4111-8111-111111111111">Open lead</a>
```

With a store guard:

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
- **`storeId` (`crmStoreId`)**: DriveCentric's Store GUID (`store.getStoreGuid()`). Optional.

To read both values from a live session:

1. Enable **Smart List Export** in the popup, open **Leads** or **Appointments**, and click **Export** (next to `⋮`).
2. Or open the extension popup, expand **Tools**, and use **Export visible lead IDs**, **Inspect open lead**, or **Read DriveCentric stores**.

## Exporting `customerId` & Smart List Data

DriveCentric's built-in exports omit internal `customerId` UUIDs and `drivecentric://` deeplinks. With **Smart List Export** enabled in the popup, a native **`Export | ▾`** split button appears beside `⋮` on **Leads** and **Appointments**:

1. **Direct Angular queries (no scrolling, no token scraping):** Queries DriveCentric's signed-in `HttpClient` using your currently applied filters (including active Stage & Last Attempt filters on Leads), sort order, and date range.
2. **Full-list pagination & deduplication:** Fetches every matching record across pages (up to 500/page on Leads; 100/page with automatic fallback on Appointments) and deduplicates by `appointmentGuid` / `dealGuid` / `dealId`.
3. **Zero-PII CSV output:** Downloads `drivecentric-leads-YYYY-MM-DD.csv` containing `customerId`, `storeId`, `deeplink`, and any non-PII columns you selected. Neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`) and copies deeplinks to your clipboard (up to 2,000 rows).
4. **Export Columns (`▾`):** Hides empty fields by default (**Active fields only**), supports search with clear button, drag-and-drop single fields or entire groups into **Selected order**, and enforces an explicit non-PII allowlist (`ALLOWED_EXPORT_KEYS`) in the `MAIN`-world extractor.

## Popup behavior

- **Lead ID:** Paste or type a UUID or `drivecentric://` URL and press `Enter` or click **Open lead**. Paste fills only and never auto-opens.
- **Destination:** Shows the target DriveCentric PWA/tab, multi-tab list, or fallback tab.
- **Tools:** Opt-in toggles for **Smart List Export**, **Stage & Attempt Filters**, and **Filter Presets**, plus quick diagnostic helpers (**Export visible lead IDs**, **Inspect open lead**, **Read DriveCentric stores**).
- **Update notification:** Checks GitHub Releases every 6 hours (zero extra host permissions). When a newer version is available, a badge appears on the toolbar icon and a download pill appears in the popup header.
- **Settings** (gear icon, `Esc` to close):
  - **Modal mode:** `Auto-close previous lead` (default — closes lead carousels only), `Stack new lead on top`, or `Require manual close first`.
  - **Fallback URL:** `https://` DriveCentric URL opened when no tab is running (default: `https://core.drivecentric.io/`).
  - **Store GUID guard:** Optional default `crmStoreId` when links omit one.
- **Recent activity:** Stores only lead UUIDs, status, timestamp, and origin (never query strings). Click any row to refill the input.

## Tests

Requires Node.js 20+:

```bash
node --test tests/popup.test.mjs
```

## License

[MIT](LICENSE)
