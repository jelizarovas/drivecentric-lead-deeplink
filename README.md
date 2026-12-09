# DriveCentric Lead Deeplinks

Chrome extension (Manifest V3) that opens DriveCentric lead modals from `drivecentric://` links inside your active DriveCentric tab or installed Chrome PWA window. It also ships opt-in tools for Stage and Last Attempt filtering, saved filter presets, and zero-PII Smart List CSV exports.

Unofficial and unaffiliated with DriveCentric.

![DriveCentric Lead Deeplinks popup](docs/popup.png)

## Why I built this

DriveCentric has no per-lead URLs and [no deeplink feature requests](https://drivecentric.canny.io/feature-requests?search=deeplink) on its roadmap. Every lead lives inside an Angular modal in the signed-in SPA, so external tools like appointment boards, call logs, and reporting apps have no link to open a customer record.

Working the Leads list every day has its own friction. DriveCentric will not let you exclude dead or delivered deals from a Smart List. It has no Last Attempt filter, so customers you already called today sit right next to customers you still need to reach. And if you cover leads for a teammate, you end up rebuilding the same four or five filters by hand every time you switch views.

![DriveCentric Leads filters and presets workflow](docs/filters-workflow.svg)

Here is what changes once you turn the tools on:

- **Switch between lead buddies in one click.** Save a filter preset per teammate, source, or workflow on Leads and Appointments. Switching from your own queue to a lead buddy's queue takes one click instead of rebuilding five filters.
- **Drop inactive leads out of your queue.** Exclude Dead, Delivered, Sold, or Snoozed stages right from `+ Add Filter` on Leads. Only active buyers stay in your table, the Lead Carousel, and CSV exports.
- **Watch your list shrink as you make calls.** Set `Last Attempt` to `Older than -> Today` on Leads. Every time you call, text, or email a customer, that lead disappears from the list until tomorrow. You can actually see progress as the counter drops.
- **Jump straight to any lead from external tools.** Click a `drivecentric://` link carrying only DriveCentric's opaque Customer UUID. No customer PII sits in the URL. If the link includes `?storeId=`, the extension switches stores automatically after checking that no unsaved-work modal is open.
- **Export Smart Lists with `customerId` and deeplinks.** Pull full paginated CSVs from Leads or Appointments with a zero-PII lock and drag-and-drop column order.

> **Maintenance note.** In-page features call DriveCentric's internal Angular services (`openCarousel`, `dialogService.openV2`, `smartListService`, `pipelineViewFilters`, and `appointmentFiltersService`). A DriveCentric frontend update can break these hooks. If something stops working after a DriveCentric release, inspect and patch [`extension/shared/drivecentric-main-opener.js`](extension/shared/drivecentric-main-opener.js).

## Opt-in tools, off by default

![Extension popup DriveCentric Tools toggles](docs/popup-tools.svg)

All three in-page DriveCentric tools start turned off on a fresh install. Out of the box, the extension touches none of DriveCentric's UI and only handles `drivecentric://` deeplinks.

Open the extension popup and expand `Tools` to turn on what you want:

| Tool | Default | Where it runs | What it adds |
| --- | --- | --- | --- |
| Smart List Export | Off | Leads and Appointments | `Export \| ▾` split button and drag-and-drop Export Columns modal |
| Stage & Attempt Filters | Off | Leads | `Stage` and `Last Attempt` options inside `+ Add Filter` |
| Filter Presets | Off | Leads and Appointments | `Presets ▾` menu to save, apply, reorder, and edit filter presets |

Your toggle choices sync across Chrome profiles through `chrome.storage.sync`, with a local fallback. Flipping a tool off removes its UI and tears down its page hooks right away. IT admins can also lock any toggle or pin a store GUID through Chrome Managed Policy in [`extension/managed_schema.json`](extension/managed_schema.json).

## Leads and Appointments filters

### Stage filter on Leads

Open `+ Add Filter` and pick `Stage` to choose which deal stages stay visible: `Lead`, `Engaged`, `Snoozed`, `Visit`, `Appraisal`, `Proposal`, `Sold`, `Delivered`, `Dead`, and `No Stage`.

The filter runs at DriveCentric's data layer (`smartListService.getSmartListDetails`) and backfills pages automatically so you do not end up with half-empty scroll pages. The table header updates with a `matched / total` count prefix, and the same exclusions carry into the Lead Carousel and CSV exports. Clicking DriveCentric's native `Clear All` clears Stage and Last Attempt filters along with native filters.

### Last Attempt filter on Leads

Open `+ Add Filter` and pick `Last Attempt` to filter leads by their `latestAttempt` timestamp:

- **Older than -> Today (`Before today`).** Hides every lead you have already contacted since 12:00 AM local time today. Keep `Include never attempted` checked to keep untouched leads in the same working queue.
- **Within last -> Today (`Today`).** Shows only leads you have attempted to contact since 12:00 AM today.
- **Rolling windows.** Pick a quick chip (`24h`, `3d`, `7d`, `14d`, `30d`) or type any custom number of hours or days.
- **Never.** Shows only leads with no recorded attempt yet.

### Filter presets on Leads and Appointments

Click `Presets ▾` in the Smart List header to save your active filters, including Stage and Last Attempt on Leads.

- **Smart rolling dates.** Keep a preset's exact date range or switch it to a rolling window (`Today`, `Yesterday`, `This Week`, `This Month`, `Last 7/14/30/60 days`, `Last N days`, or `Last N months`). Pair a rolling date with `Last Attempt -> Before today` and midnight rolls forward every morning on its own.
- **Inline preset editing.** Click the pencil icon in `Manage Presets` to change any saved preset without rebuilding it on the page. Click any filter row to open a dropdown (with the full dealership user roster pulled from `allUsers`), click `+` to add a filter, `✕` to remove one, or `Use current` to pull in the page's current filters.
- **Manage Presets.** Drag rows to reorder, toggle eye visibility in the quick menu, or delete presets. Every change saves immediately.

DriveCentric's Appointments API does not return lead deal stages or last-attempt timestamps, so Stage and Last Attempt filters only run on Leads. Appointments supports Filter Presets and Smart List Export.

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

### Pre-packaged zip

1. Download the latest `drivecentric-lead-deeplink-v*.zip` from [GitHub Releases](https://github.com/jelizarovas/drivecentric-lead-deeplink/releases/latest) and unzip it.
2. Open `chrome://extensions` and turn on Developer mode.
3. Click `Load unpacked` and select the unzipped folder.

### From source

1. Clone this repository.
2. Open `chrome://extensions`, turn on Developer mode, click `Load unpacked`, and select `extension/`.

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

When a link includes `storeId` and your open tab is on a different store, the extension checks that the target store is selectable in your account, verifies no unsaved-work modal is open, switches stores, and opens the lead.

## Integrating into your app

### Web apps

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

Pass a second argument if the extension lives in a non-default Chrome profile, for example `"Profile 1"`. The script builds `~/Applications/DriveCentricLauncher.app` using built-in macOS `osascript` and registers `drivecentric://` with Launch Services.

### Native Windows apps

1. Open [`os-protocol/register-windows.reg`](os-protocol/register-windows.reg) and replace `YOUR_EXTENSION_ID` with the 32-character ID from `chrome://extensions`.
2. Double-click the `.reg` file to register `drivecentric://`.

## Finding `leadId` and `storeId`

- **`leadId` (`customerId`).** DriveCentric's Customer UUID (UUID v4), not a deal ID or external lead ID.
- **`storeId` (`crmStoreId`).** DriveCentric's Store GUID (`store.getStoreGuid()`). Optional.

To read both values from a live session, enable `Smart List Export` in the popup, open Leads or Appointments, and click `Export`. You can also open the popup, expand `Tools`, and run `Export visible lead IDs`, `Inspect open lead`, or `Read DriveCentric stores`.

## Exporting `customerId` and Smart List data

DriveCentric's built-in exports leave out internal `customerId` UUIDs and `drivecentric://` deeplinks. With `Smart List Export` enabled in the popup, an `Export | ▾` split button appears beside `⋮` on Leads and Appointments.

- **Direct Angular queries.** The extractor queries DriveCentric's signed-in `HttpClient` using your active filters (including Stage and Last Attempt filters on Leads), sort order, and date range. No table scrolling, no token scraping.
- **Full pagination and deduplication.** Pulls every matching row in batches (up to 500 per page on Leads, 100 per page with native fallback on Appointments) and deduplicates by `appointmentGuid`, `dealGuid`, or `dealId`.
- **Zero-PII CSV output.** Downloads `drivecentric-leads-YYYY-MM-DD.csv` with `customerId`, `storeId`, `deeplink`, and any non-PII columns you picked. Strips `0001-01-01T` empty-date sentinels, neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`), and copies deeplinks to your clipboard up to 2,000 rows.
- **Export Columns (`▾`).** Hides empty fields by default so you only see populated columns on that view. Supports search with clear button, dragging single fields or whole groups into `Selected order`, and a hard non-PII allowlist (`ALLOWED_EXPORT_KEYS`) enforced inside the `MAIN`-world extractor.

## Popup behavior

- **Lead ID.** Paste or type a UUID or `drivecentric://` URL and press `Enter` or click `Open lead`. Pasting fills the field and never auto-opens.
- **Destination.** Shows the target DriveCentric PWA or tab, multi-tab list, or fallback tab.
- **Tools.** Opt-in toggles for `Smart List Export`, `Stage & Attempt Filters`, and `Filter Presets`, plus diagnostic actions (`Export visible lead IDs`, `Inspect open lead`, `Read DriveCentric stores`).
- **Update notification.** Checks GitHub Releases every 6 hours with zero extra host permissions. When a newer release exists, a badge appears on the toolbar icon and a download pill appears in the popup header.
- **Settings.** Open via the gear icon, press `Esc` to close. Configure modal mode (`Auto-close previous lead`, `Stack new lead on top`, or `Require manual close first`), fallback `https://` URL (default `https://core.drivecentric.io/`), and optional default Store GUID guard.
- **Recent activity.** Stores only lead UUIDs, status, timestamp, and origin, never query strings. Click any row to refill the input.

## Tests

Requires Node.js 20+:

```bash
node --test tests/popup.test.mjs
```

## License

[MIT](LICENSE)
