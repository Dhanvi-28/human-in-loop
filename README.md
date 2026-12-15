# Human-in-Loop

A lightweight Chrome Extension (Manifest V3) for human-paced property record retrieval on Karnataka's Bhoomi Land Records portal (`https://landrecords.karnataka.gov.in/Service2/`).

> **Current Status:** Stage 2 (Extension Foundation). Read-only connection status and messaging backbone only; no automated form filling or year fetching yet.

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

| District | Taluk | Hobli | Village | Supported Survey Numbers |
| --- | --- | --- | --- | --- |
| `KODAGU` | `PONNAMPETE` | `PONNAMPETE` | `HATURU` | `232`, `101`, `45` |
| `RAMANAGARA` | `RAMANAGARA` (2nd entry, value `99`) | `BIDADI` (2nd entry, value `21`) | `ABBANAKUPPE` (2nd entry, value `11`) | `10`, `25` |
| `BAGALKOTE` | `BADAMI` | `BADAMI HOBLI` | `BADAMI HOBLI VILLAGE` | `12` |

