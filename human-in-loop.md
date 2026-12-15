# human-in-loop

## 1. Project overview

A lightweight Chrome extension that automates repetitive property-record retrieval on Karnataka's Bhoomi Land Records portal while keeping the user in control of each fetch.

Target portal: https://landrecords.karnataka.gov.in/Service2/

The user works with different clients and properties. For each property, she enters the property details once. The extension selects the corresponding website dropdowns, fetches the first available historical year, and pauses. Only when she clicks **Next Year** does it select the next year and fetch again. The user reviews and analyses records herself.

## 2. Core requirements

- Reusable across different properties without code changes.
- Persistent Chrome side panel alongside the original website.
- One-time property configuration per session.
- Automatic selection of dependent dropdowns and required buttons.
- Discover available years dynamically from the portal; never hardcode years.
- Fetch exactly one year per Start or Next Year action.
- Wait for the result to load, then pause indefinitely for user review.
- Never automatically advance, including after a timeout, refresh or error.
- Preserve property selections between years; restore them only if necessary and verify before fetching.
- Allow the user to reset and configure a new property.

## 3. Property inputs

| Field | Behaviour |
| --- | --- |
| District | User selects or enters once per property |
| Taluk | User selects or enters once per property |
| Hobli | User selects or enters once per property |
| Village | User selects or enters once per property |
| Survey Number | User enters once per property |
| Surnoc | User selects once per property |
| Hissa Number | User selects once per property |
| Period | User selects once per property |
| Year | Automatically selected from available options |

The initial scope is the Old Year section. The user-selected period is fixed for the session; traversing multiple periods is not included unless subsequently confirmed. Prefer live portal options where practical, and validate every input against the actual website before proceeding.

## 4. User workflow

1. Open the Bhoomi portal and the extension side panel.
2. Enter or select the property details.
3. Click Start Automation.
4. The extension selects Old Year, District, Taluk, Hobli and Village in dependency order, enters Survey Number, clicks Go, then selects Surnoc, Hissa and Period as required by the live page.
5. Read valid year options from the populated Year dropdown.
6. Select the first available year in chronological order and click Fetch details once.
7. Verify the requested property and year and wait for the corresponding result or explicit error.
8. Display the current year, progress and status; leave the original result visible for manual review.
9. Wait until the user clicks Next Year. Then select the next valid year and click Fetch details once.
10. After the last successful fetch, show completion and disable Next Year. Keep the final record visible.
11. New Property clears the session and allows fresh inputs.

## 5. Interface

Use a clean, compact Chrome side panel with two views:

- Configuration: property inputs, validation messages and Start Automation.
- Review: property summary, current year, progress (e.g. 3 of 8), status, Next Year, Retry (on error), and New Property.

Disable conflicting controls while a request is in progress. Show actionable errors. Previous Year and a floating controller are optional enhancements, not MVP requirements. Automatically clicking View or opening RTC tabs is not part of the MVP; the user may do that manually.

## 6. Technology and architecture

- HTML and CSS: side panel interface.
- Vanilla JavaScript: automation, validation and state management.
- Chrome Extension Manifest V3 and Side Panel API: extension shell.
- Content scripts: interact with the portal DOM using normal UI events.
- Runtime messaging: communication between side panel, service worker and content script.
- MutationObserver or bounded condition-based waits: detect dependent options and result changes.
- chrome.storage.session: temporary per-tab task state, if needed; no permanent client records by default.

Suggested structure:

```text
human-in-loop/
  manifest.json
  background.js
  content.js
  sidepanel.html
  sidepanel.css
  sidepanel.js
  README.md
  tests/
```

Use minimum necessary permissions, restricted to the target portal. Bind each task to its originating tab and reject commands on unrelated tabs. Keep all executable code packaged locally.

## 7. Automation and state logic

States: IDLE, CONFIGURING, FETCHING, WAITING_FOR_USER, ERROR, COMPLETED.

Start validates inputs, configures the property, discovers years and fetches only the first year. Next Year is allowed only after successful review-ready state. Before each fetch, verify the selected property and target year. Use an in-flight lock to prevent double clicks and duplicate requests. Advance the index only after a verified successful response. On error, retain the intended year for explicit Retry. Do not use an unattended loop over years.

Inspect the live DOM before implementing selectors. Do not invent element IDs or assume the site uses standard select elements. Trigger the events required by the actual controls and wait for dependent data to become ready. Distinguish fresh results from stale results using verified page behaviour. If navigation, refresh, manual edits or session expiry invalidate state, pause and require explicit recovery. Use bounded timeouts, not arbitrary fixed sleeps as the primary synchronization mechanism.

## 8. Scope exclusions and safeguards

No AI/LLM, Python backend, database, cloud hosting, analytics, scraping of owner information, document downloads, or automatic RTC View clicks in the MVP. No unattended bulk fetching. Do not bypass CAPTCHA, authentication, access restrictions or rate limits. Confirm the portal permits the intended automation before live use. Keep property inputs local and temporary; do not transmit client details to third parties.

## 9. Acceptance criteria

- Install as an unpacked Chrome extension and open the side panel.
- Configure a property and fetch its first valid historical year with one Start click.
- Wait indefinitely without fetching another year.
- Each Next Year click fetches exactly one subsequent available year.
- Handle nonconsecutive years, one-year properties, empty year lists and the final year correctly.
- Handle slow loading, invalid inputs, missing options, failed requests and double clicks without silently skipping years.
- Verify that changing property details via New Property cannot reuse stale selections or years.
- Keep the fetched result visible and preserve normal manual portal interaction.
- Test with at least two authorised properties and document actual results and any unresolved limitations.

## 10. Implementation sequence

1. Inspect the live portal and confirm permissions, selectors, dropdown dependencies, year ordering and result-loading behaviour.
2. Build and test the content-script automation for a single property and year.
3. Add dynamic year discovery and explicit Next Year handling.
4. Build the side panel, messaging, state management and error recovery.
5. Test using mock DOM fixtures, then authorised live records if available.
6. Document installation through chrome://extensions > Developer mode > Load unpacked and provide usage instructions.

## 11. Open technical questions

Live DOM selectors and portal automation policies have not yet been verified. Whether multiple periods or automatic RTC View navigation are needed remains unconfirmed; both are excluded from the initial implementation. The proposed default is chronological year order and a fixed user-selected period.
