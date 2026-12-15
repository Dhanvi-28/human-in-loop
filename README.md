# Human-in-Loop

A lightweight Chrome Extension (Manifest V3) for human-paced property record retrieval on Karnataka's Bhoomi Land Records portal (`https://landrecords.karnataka.gov.in/Service2/`).

> **Current Status:** Stage 5B (Fetch Details Automation & Human-in-the-Loop Review on local mock fixture). Live portal automated selections remain disabled until portal permission is confirmed.

## Revised Stage 5 Development Plan

- **Stage 5A:** Session initialization, immutable property snapshot, chronological year queue, oldest-year selection, and safe tab-specific session restoration.
- **Stage 5B (Current):** Automatic first-year `Fetch details` execution, fresh result detection, indefinite `Awaiting Human Review` pause, and explicit `Next Year` progression.
- **Stage 5C (Next):** `Previous Year`, `Retry`, `Completed` state, and full `New Property` recovery.

## Stage 5B Session States & Mock Result Scenarios

- **Session States:** `Selecting Year`, `Fetching Records`, `Awaiting Human Review`, `No Records Available`, `Error`.
- **Mock Scenarios (`KODAGU` → `PONNAMPETE` → `PONNAMPETE` → `HATURU` → `232` → `*` → `24` → `1-78943`):**
  - `2000-2001`: Successful fetch (2 synthetic rows).
  - `2001-2002`: Identical consecutive table content (verifies DOM node replacement detection).
  - `2022-2023`: Delayed response (320ms).
  - `2024-2025`: Confirmed `No Records Available` response (`grdOldOwnerDetails` hidden).
  - `2025-2026`: Final available year (`Next Year` disabled).
- **Simulated Fetch Failure (`...` → `HATURU` → Survey `101` → `*` → `1` → `31-100` → `2025-2026`):** Returns `FETCH_FAILED` without incrementing fetched count.

## Manual Chrome Testing (Stage 5B)

1. Reload the unpacked extension in `chrome://extensions`.
2. Serve this folder locally (e.g. `python -m http.server 8000`) and open `http://localhost:8000/tests/mock-bhoomi.html`.
3. Configure `232 / * / 24 / 1-78943` and click **Start Session**.
4. Verify the extension selects `2000-2001`, clicks **Fetch details** once, displays the synthetic table, and pauses indefinitely in **Awaiting Human Review** (`1 of 5`, `1 of 5 fetched`).
5. Click **Next Year** for `2001-2002` (identical table), `2022-2023` (delayed), `2024-2025` (`No Records Available`, fetched count unchanged), and `2025-2026` (final year, **Next Year** disabled).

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

