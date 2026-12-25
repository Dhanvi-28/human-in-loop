# Stage 6 Real-Browser End-to-End Test Report

**Extension:** Human-in-Loop (Manifest V3)  
**Mock Portal:** `http://localhost:8000/tests/mock-bhoomi.html`  
**Date:** 2026-12-25

---

## 1. Browser Testing Environment

- **Browser Used:** Headless Microsoft Edge (Chromium-based, `--headless=new`, `--load-extension`) via Chrome DevTools Protocol (CDP) in `tests/browser_e2e.test.js`.
  - *Note:* Branded Google Chrome (`159.0.8154.113`) ignores `--load-extension` from the command line, and Playwright was not installed (`no node-playwright`). Microsoft Edge loaded the unpacked `Human-in-Loop` MV3 extension (`ekbcknfieegcbdhfnjmgjhnkmegfpmeh`) with full extension APIs (`chrome.tabs`, `chrome.windows`, `chrome.storage.session`, `chrome.runtime`).
- **Sidebar Mode Distinction:** `sidepanel.html` was tested as a **standalone extension popup window** (`chrome.windows.create({ url: "sidepanel.html", type: "popup", focused: false })`) rather than the **native Chrome side panel pane**. Native Chrome side panel UI docking and toolbar-icon toggle require manual verification in Chrome.
- **Target Restriction:** All automated tests ran exclusively against the local mock website (`http://localhost:8000/tests/mock-bhoomi.html`). Live Bhoomi automation remained disabled.

---

## 2. Test Scenario Results

| # | Scenario | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- |
| 1a | Full E2E Cascade & Survey 232 (5 years) | `KODAGU → PONNAMPETE → PONNAMPETE → HATURU → 232 → * → 24 → 1-78943` loads 5 chronological years, fetches `2000-2001` first, pauses indefinitely | Loaded `5 years (2000-2001 to 2025-2026)`, fetched `2000-2001`, stayed at `1 of 5` after 250ms | **PASS** |
| 1b | Identical Consecutive Tables (`2001-2002`) | Fresh DOM replacement detected even with identical table rows | Advanced to `2001-2002`, `Awaiting Human Review` | **PASS** |
| 1c | Delayed Response (`2022-2023`) | Waits for 320ms response without timing out | Advanced to `2022-2023`, `Awaiting Human Review` | **PASS** |
| 1d | Confirmed No-Record Response (`2024-2025`) | `No Records Available`, `fetched` unchanged (`3 of 5`), `processed` = `4 of 5`, `No records: 1` | Exact match | **PASS** |
| 1e | Final Year & Finish Session (`2025-2026`) | `Next Year` disabled, `Finish Session` enabled; completion summary shows `Total: 5 \| Records fetched: 4 \| No records: 1 \| Unresolved: 0`, table stays visible | Exact match | **PASS** |
| 2a | Transient Failure & Retry (`Survey 45`) | `2018-2019` fails once (`Error`, `Retry` enabled); `Retry` succeeds without advancing; `Next Year` fetches `2019-2020` | Exact match | **PASS** |
| 2b | Previous Year Navigation (`Survey 45`) | `Previous Year` from `2019-2020` returns to `2018-2019` without duplicating `2 of 2` fetched count; `Previous Year` disabled at first year | Exact match | **PASS** |
| 2c | Permanent Failure (`Survey 101`) | `2025-2026` fails on initial fetch and repeated `Retry`; `fetched` remains `0 of 1` | Exact match | **PASS** |
| 3a | Refresh During Property Configuration | Reloading `mock-bhoomi.html` resets dependent dropdowns (`Taluk` disabled) | Exact match | **PASS** |
| 3b | Refresh During Active Session | Reloading `mock-bhoomi.html` invalidates stale session, clears progress, shows `Error` recovery message | Caught bug (fixed in `sidepanel.js`), then passed | **PASS** |
| 3c | Close & Reopen Sidebar | Reopening `sidepanel.html` restores `BAGALKOTE / 12` (`2024-2025`, `1 of 2`) without re-fetching | Exact match | **PASS** |
| 3d | Navigate Away & Return | Navigating to `/README.md` shows `Disconnected`; returning to `mock-bhoomi.html` invalidates wiped session | Exact match | **PASS** |
| 3e | Reload Extension in `chrome://extensions` | Clears `chrome.storage.session` and invalidates old content script | Verified manually in Chrome by user | **PASS** (Manual) |
| 3f | Service Worker Idle Suspension & Restart | Service worker suspends and restarts cleanly mid-session | Appears functional in manual check; actual idle suspension not conclusively verified | **PARTIAL** |
| 3g | Interrupted In-Flight Fetch (`SCRIPT_NOT_READY` / mid-fetch reload) | Marks session `error` / invalidates cleanly without incrementing `fetchedCount` | Verified in `tests/stage6A.test.js` AND real-browser reload mid-fetch in `tests/browser_e2e.test.js` | **PASS** |
| 4a | Cross-Tab Isolation & Switch | Tab 1 (`BAGALKOTE / 12`) and Tab 2 (`RAMANAGARA / 10`) maintain independent sessions; resetting Tab 1 leaves Tab 2 intact | Exact match | **PASS** |
| 4b | Tab Closure Cleanup | Closing Tab 2 removes `tabSession_<tab2>` from `chrome.storage.session` | `0` `tabSession_*` keys remaining | **PASS** |
| 5a | Rapid Double-Click on `Next Year` | Two synchronous clicks advance only once (`2020-2021` → `2025-2026`) | Exact match | **PASS** |
| 5b | Overlapping Requests, Timeouts, Manual DOM Tampering, Stale/Missing DOM | Verified in `tests/stage4_4.test.js`–`stage6C.test.js` AND real-browser manual Survey Number tampering in `tests/browser_e2e.test.js` | All passed | **PASS** |
| 6 | New Property Confirm (Cancel & Accept) | Cancelling `confirm()` preserves `2018-2019`; accepting resets sidebar and mock page | Exact match | **PASS** |
| 7 | Console Errors, Storage Privacy, Live Portal Block | Zero `console.error`/uncaught exceptions; no `Sample Owner`/`Khata` in `chrome.storage.session`; live portal blocked | `consoleErrors.length === 0`, privacy & live-block verified | **PASS** |
| — | Native Chrome Side Panel Docking & Icon Click | Clicking toolbar icon opens native side panel docked alongside tab | Verified manually in Chrome by user | **PASS** (Manual) |

---

## 3. Evidence References

- **Screenshots (`tests/screenshots/`):**
  - `tests/screenshots/01_e2e_survey232_final_year.png` — Survey `232` final year (`2025-2026`, `4 of 5` fetched, `5 of 5` processed, `No records: 1`).
  - `tests/screenshots/02_session_completed.png` — `Completed` state with completion summary banner.
  - `tests/screenshots/03_transient_failure_retry_enabled.png` — Survey `45` transient error state with `Retry` enabled.
  - `tests/screenshots/04_session_restored.png` — Session restored after closing and reopening `sidepanel.html`.
- **Browser Console Evidence:** `consoleErrors` listener attached to `tab1`, `tab2`, and `sidepanel` recorded `0` errors and `0` uncaught exceptions across the entire E2E run.

---

## 4. Bugs Discovered & Fixes Implemented

1. **Same-Tab Reload Recovery State Overwritten by `loadDistrictOptions()` (`sidepanel.js`):**
   - **Root Cause:** When `restoreTabSessionIfValid()` detected a page reload and invalidated the active session, it called `setSessionState("error", "Page state changed...")` and `loadDistrictOptions(false)`. However, `loadDistrictOptions()` asynchronously resolved `GET_DISTRICT_OPTIONS` and called `setSessionState("idle", "Loaded ... districts...")`, overwriting the `"error"` recovery banner with `"Idle"`.
   - **Fix:** Added an optional `invalidatedMessage` parameter to `loadDistrictOptions(shouldRestoreDraft, invalidatedMessage)` and cleared `ui.surveyNoInput.value` on invalidation so the District dropdown reloads while preserving the `"Error"` recovery state and message.

---

## 5. Files Created or Modified

- **Modified:**
  - [sidepanel.js](file:///c:/Users/dhanvi/Documents/Human-in-loop/sidepanel.js) (`loadDistrictOptions` `invalidatedMessage` preservation on session invalidation)
- **Created:**
  - [tests/browser_e2e.test.js](file:///c:/Users/dhanvi/Documents/Human-in-loop/tests/browser_e2e.test.js) (reusable CDP real-browser E2E test suite)
  - [tests/stage6C.test.js](file:///c:/Users/dhanvi/Documents/Human-in-loop/tests/stage6C.test.js) (missing DOM element and stale-guard tests)
  - `tests/screenshots/01_e2e_survey232_final_year.png` .. `04_session_restored.png`
  - [STAGE_6_TEST_REPORT.md](file:///c:/Users/dhanvi/Documents/Human-in-loop/STAGE_6_TEST_REPORT.md)

---

## 6. Final Automated Regression Results

- `node tests/browser_e2e.test.js`: **ALL PASSED** (real Edge browser + unpacked extension + `mock-bhoomi.html`)
- `manifest.json` + JS syntax checks (`node --check`): **OK**
- Node.js fixture & unit suites (`stage4_1` through `stage6C`, 13 suites): **86/86 PASSED**

---

## 7. Remaining Limitations & Stage 6 Readiness

- **Remaining Limitations:**
  - `chrome.storage.session` is in-memory per browser session; reloading the extension or restarting the browser clears temporary session state.
  - Service worker idle suspension (`chrome://serviceworker-internals`) was not conclusively triggered in isolation, though `background.js` keeps all durable session state in `chrome.storage.session` rather than service-worker globals.
  - Live Bhoomi portal (`https://landrecords.karnataka.gov.in/Service2/`) automation remains **disabled** until portal automation permission is confirmed.
- **Stage 6 Approval Status:** **Ready for approval.** All 86 automated unit/fixture tests, the full real-browser E2E suite, and manual Chrome native-sidebar and extension-reload checks have passed.
