# Human-in-Loop

A lightweight Chrome Extension (Manifest V3) for human-paced property record retrieval on Karnataka's Bhoomi Land Records portal (`https://landrecords.karnataka.gov.in/Service2/`).

> **Current Status:** Stage 5C (Previous Year, Retry, Session Completion, and New Property on local mock fixture). Live portal automated selections remain disabled until portal permission is confirmed.

## Revised Stage 5 Development Plan

- **Stage 5A:** Session initialization, immutable property snapshot, chronological year queue, oldest-year selection, and safe tab-specific session restoration.
- **Stage 5B:** Automatic first-year `Fetch details` execution, fresh result detection, indefinite `Awaiting Human Review` pause, and explicit `Next Year` progression.
- **Stage 5C (Current):** `Previous Year`, `Retry` (transient & permanent failure handling), `Finish Session` with completion summary, and `New Property` reset with confirmation.

## Stage 5C Session Lifecycle & Mock Scenarios

- **Session States:** `Selecting Year`, `Fetching Records`, `Awaiting Human Review`, `No Records Available`, `Error`, `Completed`.
- **Completion Rule:** A session can only be finished when all available years are processed (`fetched + no_records === totalYears` and `unresolved === 0` and `failed === 0`).
- **Mock Scenarios:**
  - `KODAGU / HATURU / 232 / * / 24 / 1-78943`: `2000-2001` (success), `2001-2002` (identical table), `2022-2023` (delayed), `2024-2025` (`No Records Available`), `2025-2026` (final year) → `4 of 5` fetched, `5 of 5` processed, `1` no records, `0` unresolved.
  - `KODAGU / HATURU / 45 / * / 1 / 41-100`: `2018-2019` fails on first attempt (**transient failure**), succeeds on **Retry**.
  - `KODAGU / HATURU / 101 / * / 1 / 31-100`: `2025-2026` fails on every attempt (**permanent failure**).

## Manual Chrome Testing (Stage 5C)

1. Reload the unpacked extension in `chrome://extensions`.
2. Serve this folder locally (e.g. `python -m http.server 8000`) and open `http://localhost:8000/tests/mock-bhoomi.html`.
3. Test **Transient Failure & Retry** (`45 / * / 1 / 41-100`): verify `2018-2019` fails once, **Retry** succeeds without advancing, **Next Year** fetches `2019-2020`, **Previous Year** returns to `2018-2019` without duplicating progress, and **Finish Session** completes the session.
4. Test **New Property**: click **New Property** during an unfinished session (verify confirmation prompt), and verify both the sidebar and mock webpage reset cleanly without retaining previous selections.

## Stage 6 Recovery & Known Limitations

- **Session Recovery:**
  - Closing and reopening the side panel revalidates the webpage state (`VALIDATE_SESSION_STATE`) before restoring an active or completed session; if the webpage was refreshed or manually modified, the stale session is cleared with a recovery prompt instead of silently resuming.
  - Refreshing the mock webpage while the side panel is open is detected via `pageInstanceId` and resets/invalidates stale state automatically.
  - Closing a browser tab cleans up `tabSession_<tabId>` and `tabDraft_<tabId>` in `chrome.storage.session`.
- **Known Limitations:**
  - `chrome.storage.session` is temporary in-memory browser session storage: extension reloads or full browser restarts clear active sessions and drafts.
  - Live Bhoomi portal (`https://landrecords.karnataka.gov.in/Service2/`) automated selection and fetching remain **disabled** until portal automation permission is confirmed.

## Files & Responsibilities

- `manifest.json`: Manifest V3 configuration (`sidePanel` and `storage` permissions, host permission restricted to `https://landrecords.karnataka.gov.in/Service2/*`).
- `selectors.js`: Centralized, verified DOM selectors from `WEBSITE_INSPECTION.md`.
- `background.js`: Service worker managing side panel click behavior, active-tab connection checks, and `chrome.storage.session` metadata.
- `content.js`: Read-only content script restricted to the Bhoomi Service2 portal (`PING` health and Old Year tab visibility check).
- `sidepanel.html` / `sidepanel.css` / `sidepanel.js`: Side panel UI displaying the extension name and live read-only connection status.

## Load Unpacked in Chrome

1. Open Chrome and navigate to `chrome://extensions`.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this project folder (`Human-in-loop`).
4. Click the **Human-in-Loop** extension icon in the Chrome toolbar to open the side panel.
5. Open `https://landrecords.karnataka.gov.in/Service2/` in the active tab and verify the side panel updates to **Connected** (and **Connected (Old Year)** after you click the **Old Year** tab).

## Supported Local Mock Fixture Combinations (`tests/mock-bhoomi.html`)

Serve the project folder locally (e.g. `python -m http.server 8000` or `npx serve .`) and open `http://localhost:8000/tests/mock-bhoomi.html` for Stage 4 testing:

| District | Taluk | Hobli | Village | Survey | Surnoc | Hissa | Period | Expected Available Years (Chronological) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `KODAGU` | `PONNAMPETE` | `PONNAMPETE` | `HATURU` | `232` | `*` | `24` (`281`) | `1-78943` (`...2025-2026`) | `2000-2001`, `2001-2002`, `2022-2023`, `2024-2025`, `2025-2026` |
| `KODAGU` | `PONNAMPETE` | `PONNAMPETE` | `HATURU` | `232` | `*` | `24` (`281`) | `11-179963` (`...2015-2016`) | `2010-2011`, `2013-2014`, `2015-2016` |
| `KODAGU` | `PONNAMPETE` | `PONNAMPETE` | `HATURU` | `232` | `*` | `24` (`281`) | `12-4942` (`...2015-2016`) | `2015-2016` (single-year) |
| `KODAGU` | `PONNAMPETE` | `PONNAMPETE` | `HATURU` | `232` | `*` | `24` (`281`) | `13-10001` (`...2000-2001`) | Unavailable (`YEAR_UNAVAILABLE`) |
| `KODAGU` | `PONNAMPETE` | `PONNAMPETE` | `HATURU` | `232` | `*` | `22` (`796` / `800`) | `21-100` / `22-200` | `2022-2023`..`2024-2025` / `2016-2017`..`2017-2018` |
| `KODAGU` | `PONNAMPETE` | `PONNAMPETE` | `HATURU` | `101` | `*` | `1` (`101`) | `31-100` (`...2025-2026`) | `2025-2026` (single-year) |
| `RAMANAGARA` | `RAMANAGARA` (`99`) | `BIDADI` (`21`) | `ABBANAKUPPE` (`11`) | `10` | `*` (`1`) | `1` (`301` / `302`) | `51-100` / `52-200` | `2020-2021`, `2025-2026` / `2006-2007`, `2007-2008` |
| `BAGALKOTE` | `BADAMI` | `BADAMI HOBLI` | `BADAMI HOBLI VILLAGE` | `12` | `*` | `1` (`601`) | `61-100` (`...2025-2026`) | `2024-2025`, `2025-2026` |

