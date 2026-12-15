# Website Inspection: Karnataka Bhoomi Land Records Portal

**Target URL:** `https://landrecords.karnataka.gov.in/Service2/`  
**Inspection Status:** **Completed (Manual DevTools Inspection + Captured DOM JSONs)**  
**Sources:** `INITIAL_DOM.json`, `OLD_YEAR_DOM.json`, `POPULATED_DOM.json`, and manual Chrome DevTools verification.

---

## 1. Verified Portal Architecture & Behaviour

- **Platform:** ASP.NET WebForms (`<form id="aspnetForm" name="aspnetForm" method="post" action="./">`).
- **Request / Update Mechanism:**
  - Selecting `District` (and subsequent cascading controls) triggers an **AJAX POST** (`XHR`) request to `/Service2/` returning `200 OK`.
  - Dependent dropdowns update dynamically via ASP.NET `UpdatePanel` partial postbacks without a full page reload.
  - Every `<select>` and the Survey Number `<input>` uses an inline `onchange` handler:
    `javascript:setTimeout('__doPostBack(\'<control_name>\',\'\')', 0)`
- **Verified Interaction Sequence:**
  1. Ensure **Old Year** tab (`#ctl00_MainContent_Tab3`) is active.
  2. Select `District` → wait for `Taluk` options.
  3. Select `Taluk` → wait for `Hobli` options.
  4. Select `Hobli` → wait for `Village` options.
  5. Select `Village`.
  6. Enter `Survey Number`.
  7. Click `GO` (`#ctl00_MainContent_btnOGO`) → wait for `Surnoc` (`#ctl00_MainContent_ddlOSurnocNo`) to become enabled and populated.
  8. Select `Surnoc` → wait for `Hissa` to populate/enable.
  9. Select `Hissa` → wait for `Period` to populate/enable.
  10. Select `Period` → wait for `Year` to populate/enable.
  11. Select `Year`.
  12. Click `Fetch details` (`#ctl00_MainContent_btnOFetchDetails`) → wait for fresh results.
- **Disabled State Before `GO`:** `Surnoc`, `Hissa`, `Period`, `Year`, and `Fetch details` are disabled before `GO` is clicked. After `GO`, `Surnoc` enables first, and remaining dropdowns populate sequentially.
- **Year Switching:** Verified manually (`2000-2001` → `2001-2002`) without re-entering the entire property. However, the extension must still verify `Period` (and property selections) before every fetch rather than assuming universal persistence.

---

## 2. Verified Selector Mapping

### 2.1 Language & Section Tabs
| Control | Tag / Type | `id` | `name` | Notes |
| --- | --- | --- | --- | --- |
| Kannada Toggle | `<input type="submit">` | `ctl00_btnKannada` | `ctl00$btnKannada` | `onclick="Forcolor;"` |
| English Toggle | `<input type="submit">` | `ctl00_btnEnglish` | `ctl00$btnEnglish` | `onclick="Forcolor;"` |
| Current Year Tab | `<input type="submit">` | `ctl00_MainContent_Tab2` | `ctl00$MainContent$Tab2` | Default active tab on load |
| Old Year Tab | `<input type="submit">` | `ctl00_MainContent_Tab3` | `ctl00$MainContent$Tab3` | Target section for this extension |

### 2.2 Old Year Form Controls (`OLD_YEAR_DOM.json` & `POPULATED_DOM.json`)
| Field | Tag / Type | `id` | `name` | Placeholder (`text` / `value`) |
| --- | --- | --- | --- | --- |
| District | `<select>` (`select-one`) | `ctl00_MainContent_ddlODist` | `ctl00$MainContent$ddlODist` | `"Select District"` / `"0"` |
| Taluk | `<select>` (`select-one`) | `ctl00_MainContent_ddlOTaluk` | `ctl00$MainContent$ddlOTaluk` | `"Select Taluk"` / `"Select Taluk"` (initial), `"0"` (populated) |
| Hobli | `<select>` (`select-one`) | `ctl00_MainContent_ddlOHobli` | `ctl00$MainContent$ddlOHobli` | `"Select Hobli"` / `"Select Hobli"` (initial), `"0"` (populated) |
| Village | `<select>` (`select-one`) | `ctl00_MainContent_ddlOVillage` | `ctl00$MainContent$ddlOVillage` | `"Select Village"` / `"Select Village"` (initial), `"0"` (populated) |
| Survey Number | `<input type="number">` | `ctl00_MainContent_txtOSurveyNo` | `ctl00$MainContent$txtOSurveyNo` | Numeric input (`onchange` triggers `__doPostBack`) |
| GO Button | `<input type="submit">` | `ctl00_MainContent_btnOGO` | `ctl00$MainContent$btnOGO` | Populates `Surnoc` |
| Surnoc | `<select>` (`select-one`) | `ctl00_MainContent_ddlOSurnocNo` | `ctl00$MainContent$ddlOSurnocNo` | `"Select Surnoc"` / `"Select Surnoc"` |
| Hissa Number | `<select>` (`select-one`) | `ctl00_MainContent_ddlOHissaNo` | `ctl00$MainContent$ddlOHissaNo` | `"Select Hissa"` / `"Select Hissa"` |
| Period | `<select>` (`select-one`) | `ctl00_MainContent_ddlOPeriod` | `ctl00$MainContent$ddlOPeriod` | `"Select Period"` / `"Select Period"` |
| Year | `<select>` (`select-one`) | `ctl00_MainContent_ddlOYear` | `ctl00$MainContent$ddlOYear` | `"Select Year"` / `"Select Year"` |
| Fetch details | `<input type="submit">` | `ctl00_MainContent_btnOFetchDetails` | `ctl00$MainContent$btnOFetchDetails` | Triggers result fetch |

### 2.3 Result Container
| Element | `id` | Verified Behaviour |
| --- | --- | --- |
| Old Year Result Table | `ctl00_MainContent_grdOldOwnerDetails` | Visible after fetch (8 rows observed in test). Remains visible between fetches; do **not** treat visibility alone as proof of a fresh fetch. |

---

## 3. Critical Data & Edge-Case Findings from Captured JSONs

1. **Year Ordering is Descending on the Portal (`POPULATED_DOM.json`):**
   - `ddlOYear` lists `2025-2026` (`value: "126"`) first down to `2000-2001` (`value: "101"`) last.
   - To satisfy the specification's **chronological order** requirement (oldest year first), the extension must parse and sort discovered non-placeholder years ascending (e.g., `2000-2001` → `2025-2026`).
2. **Duplicate Visible Labels in `Hissa`, `Period`, and `District`:**
   - `ddlODist` has duplicate `value: "29"` (`BENGALURU SOUTH` and `RAMANAGARA`).
   - `ddlOHissaNo` has duplicate visible text labels with different `value`s (e.g., `"22"` with values `"796"` and `"800"`, `"40"` with `"430"` and `"3100"`, `"41"` with `"431"` and `"3101"`).
   - `ddlOPeriod` has duplicate visible labels with different `value`s (e.g., `"2001-06-06 00:00:00 To Till Date (2015-2016)"` with `"11-179963"` and `"12-4942"`), and period labels can contain year-specific text.
   - **Implication:** Always track and select options by **`value`** (with text/index context in the UI when duplicates exist), and pause with an explicit error/prompt if a requested label is unavailable or ambiguous.
3. **Placeholder Value Variance:**
   - Unpopulated dropdowns use `"Select Taluk"`, `"Select Hobli"`, `"Select Village"`, `"Select Surnoc"`, `"Select Hissa"`, `"Select Period"`, `"Select Year"`, whereas populated `District`/`Taluk`/`Hobli`/`Village` use `"0"` for their placeholder. Placeholder detection must ignore `index === 0` / values matching `"0"` or `/^Select\s/i`.
4. **Test Property Reference (Do Not Hardcode):**
   - `KODAGU` → `PONNAMPETE` → `PONNAMPETE` → `HATURU` → Survey `232` → `GO` → Surnoc `*` → Hissa `24` → Period `2001-06-06 00:00:00 To Till Date (2025-2026)` → Years `2000-2001` to `2025-2026`.

---

## 4. Recommended Implementation Approach

- **Two-Stage Live-Synced Sidebar Configuration:**
  - **Stage 1 (Location & Survey):** Side panel dynamically mirrors `District`, `Taluk`, `Hobli`, and `Village` options from the live Old Year DOM, accepts `Survey Number`, and triggers `GO` (`#ctl00_MainContent_btnOGO`).
  - **Stage 2 (Surnoc, Hissa, Period & Start):** Side panel dynamically mirrors `Surnoc`, `Hissa`, and `Period` from the live DOM (keyed by `value` to handle duplicate labels safely). Clicking **Start Automation** discovers `ddlOYear` options dynamically, sorts them chronologically, and fetches the first year.
- **Fresh Result Detection (No Fixed Sleeps):**
  - Before clicking `Fetch details`, capture a baseline snapshot/marker of `#ctl00_MainContent_grdOldOwnerDetails` (e.g., node reference / `outerHTML` hash — without parsing or storing landowner data).
  - Wait for the ASP.NET `UpdatePanel` / XHR cycle to complete **and** for `#ctl00_MainContent_grdOldOwnerDetails` to be replaced/updated (or an error/empty state to appear), bounded by a timeout.
- **Expected Postbacks vs. Unexpected Navigation:**
  - Since cascading dropdowns and fetches use XHR `UpdatePanel` partial postbacks, `content.js` normally stays alive. If any action triggers a full reload on `/Service2/`, `background.js` will preserve active task state in `chrome.storage.session` during an active `CONFIGURING`/`FETCHING` step, while pausing/invalidating only on unexpected URL navigation or manual reload outside an active step.
- **Multi-Tab & Human-in-the-Loop Controls:**
  - Bind each session to its originating `tabId` so opening an RTC record in another tab never invalidates the session.
  - Provide **Previous Year**, **Next Year**, **Retry**, and **New Property** in the Review view, with an in-flight lock and indefinite `WAITING_FOR_USER` pause.

---

## 5. Remaining Technical Uncertainties

1. **Exact Error / Empty-Result Selector:** The captured JSONs include form controls only; the exact DOM element ID/class used when "no record found" or a server validation error occurs is not yet captured. (Mitigation: detect both `grdOldOwnerDetails` updates and visible alert/error text in the `UpdatePanel` container, and refine during live testing.)
2. **Exact Fresh-Fetch Signal:** While we know `grdOldOwnerDetails` can remain visible across fetches, whether `UpdatePanel` replaces the `<table>` DOM node on every `Fetch details` click (even if row count is identical) should be confirmed during live extension testing.
3. **Period Persistence Across All Properties:** Confirmed for `2000-2001` → `2001-2002` on the test property, but not guaranteed for every property/period. The extension will always verify `ddlOPeriod` before each fetch and re-select if reset.
4. **Portal Automation Policy:** Whether Karnataka's Bhoomi portal explicitly permits browser-extension-assisted human-paced interaction remains unverified.

---

## 6. Readiness Assessment

**Technically Ready to Begin Development:** **Yes.**  
All Old Year form selectors, control types, event triggers (`__doPostBack` via `change`), `GO` dependency ordering, `Year` format/ordering, and the result table ID (`ctl00_MainContent_grdOldOwnerDetails`) are verified from the captured JSONs. The remaining uncertainties (exact error-banner selector and node-replacement behavior on identical-row fetches) can be handled defensively in `content.js` and verified during Stage 5 live testing.
