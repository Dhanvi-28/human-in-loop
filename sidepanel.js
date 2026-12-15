(function () {
  "use strict";

  const MSG = Object.freeze({
    GET_CONNECTION_STATUS: "GET_CONNECTION_STATUS",
    CONNECTION_STATUS_CHANGED: "CONNECTION_STATUS_CHANGED"
  });

  const SESSION_STATES = Object.freeze({
    idle: { label: "Idle", className: "state-idle" },
    validating: { label: "Validating", className: "state-validating" },
    configuring: { label: "Configuring property", className: "state-configuring" },
    loading: { label: "Loading", className: "state-loading" },
    fetching: { label: "Fetching record", className: "state-fetching" },
    paused: { label: "Paused for human review", className: "state-paused" },
    completed: { label: "Completed", className: "state-completed" },
    error: { label: "Error", className: "state-error" },
    disconnected: { label: "Disconnected", className: "state-disconnected" }
  });

  const FIELD_CONFIG = Object.freeze([
    { name: "district", label: "District", inputId: "input-district" },
    { name: "taluk", label: "Taluk", inputId: "input-taluk" },
    { name: "hobli", label: "Hobli", inputId: "input-hobli" },
    { name: "village", label: "Village", inputId: "input-village" },
    { name: "surveyNo", label: "Survey Number", inputId: "input-survey-no", numeric: true },
    { name: "surnoc", label: "Surnoc", inputId: "input-surnoc" },
    { name: "hissa", label: "Hissa Number", inputId: "input-hissa" },
    { name: "period", label: "Period", inputId: "input-period" }
  ]);

  const MAX_LOG_ENTRIES = 30;

  const ui = {
    connectionBadge: document.getElementById("connection-badge"),
    connectionMessage: document.getElementById("connection-message"),
    refreshBtn: document.getElementById("refresh-btn"),
    sessionStateBadge: document.getElementById("session-state-badge"),
    sessionStatusText: document.getElementById("session-status-text"),
    propertyForm: document.getElementById("property-form"),
    formSummaryError: document.getElementById("form-summary-error"),
    startSessionBtn: document.getElementById("start-session-btn"),
    yearPosition: document.getElementById("year-position"),
    currentYearValue: document.getElementById("current-year-value"),
    yearProgressBar: document.getElementById("year-progress-bar"),
    yearProgressFill: document.getElementById("year-progress-fill"),
    prevYearBtn: document.getElementById("prev-year-btn"),
    nextYearBtn: document.getElementById("next-year-btn"),
    retryBtn: document.getElementById("retry-btn"),
    newPropertyBtn: document.getElementById("new-property-btn"),
    activityLog: document.getElementById("activity-log"),
    clearLogBtn: document.getElementById("clear-log-btn")
  };

  let activeTabId = null;
  let isPortalConnected = false;
  let lastConnectionStatus = null;

  function formatTime(date) {
    return date.toTimeString().slice(0, 8);
  }

  function appendLog(message, level = "info") {
    const item = document.createElement("li");
    item.className = "log-item" + (level !== "info" ? " log-" + level : "");

    const timeEl = document.createElement("span");
    timeEl.className = "log-time";
    timeEl.textContent = formatTime(new Date());

    const msgEl = document.createElement("span");
    msgEl.className = "log-msg";
    msgEl.textContent = message;

    item.appendChild(timeEl);
    item.appendChild(msgEl);
    ui.activityLog.prepend(item);

    while (ui.activityLog.children.length > MAX_LOG_ENTRIES) {
      ui.activityLog.removeChild(ui.activityLog.lastElementChild);
    }
  }

  function setSessionState(stateKey, detailText) {
    const state = SESSION_STATES[stateKey] || SESSION_STATES.idle;
    ui.sessionStateBadge.textContent = state.label;
    ui.sessionStateBadge.className = "state-pill " + state.className;
    if (typeof detailText === "string") {
      ui.sessionStatusText.textContent = detailText;
    }
  }

  function renderYearProgress(currentYear, position, total) {
    ui.currentYearValue.textContent = currentYear || "—";
    ui.yearPosition.textContent = position + " of " + total;
    const percent = total > 0 ? Math.round((position / total) * 100) : 0;
    ui.yearProgressFill.style.width = percent + "%";
    ui.yearProgressBar.setAttribute("aria-valuenow", String(percent));
  }

  function updateAutomationButtonsState() {
    // Stage 3: Website automation and record fetching are not enabled yet.
    ui.prevYearBtn.disabled = true;
    ui.nextYearBtn.disabled = true;
    ui.retryBtn.disabled = true;
  }

  function getTabStorageKey(tabId) {
    return "tabDraft_" + tabId;
  }

  function readFormValues() {
    const values = {};
    for (const field of FIELD_CONFIG) {
      const input = document.getElementById(field.inputId);
      values[field.name] = input ? input.value.trim() : "";
    }
    return values;
  }

  function applyFormValues(values) {
    for (const field of FIELD_CONFIG) {
      const input = document.getElementById(field.inputId);
      if (input) {
        input.value = values && typeof values[field.name] === "string"
          ? values[field.name]
          : "";
      }
    }
  }

  function clearValidationErrors() {
    for (const field of FIELD_CONFIG) {
      const input = document.getElementById(field.inputId);
      const errEl = document.getElementById("error-" + field.name);
      if (input) {
        input.classList.remove("input-invalid");
      }
      if (errEl) {
        errEl.textContent = "";
      }
    }
    ui.formSummaryError.textContent = "";
    ui.formSummaryError.hidden = true;
  }

  function validateForm() {
    clearValidationErrors();
    const values = readFormValues();
    let invalidCount = 0;

    for (const field of FIELD_CONFIG) {
      const value = values[field.name];
      const input = document.getElementById(field.inputId);
      const errEl = document.getElementById("error-" + field.name);
      let errorMsg = "";

      if (!value) {
        errorMsg = field.label + " is required.";
      } else if (field.numeric && !/^\d+$/.test(value)) {
        errorMsg = "Enter a valid numeric survey number.";
      }

      if (errorMsg) {
        invalidCount += 1;
        if (input) {
          input.classList.add("input-invalid");
        }
        if (errEl) {
          errEl.textContent = errorMsg;
        }
      }
    }

    if (invalidCount > 0) {
      ui.formSummaryError.textContent =
        "Please complete all required property fields before starting.";
      ui.formSummaryError.hidden = false;
      return { valid: false, values };
    }

    return { valid: true, values };
  }

  async function saveTabDraft(values) {
    if (activeTabId === null || !chrome.storage || !chrome.storage.session) {
      return;
    }
    try {
      await chrome.storage.session.set({
        [getTabStorageKey(activeTabId)]: values
      });
    } catch (error) {
      console.warn("[Human-in-Loop] Failed to save tab draft:", error);
    }
  }

  async function loadTabDraft(tabId) {
    if (tabId === null || !chrome.storage || !chrome.storage.session) {
      applyFormValues(null);
      return;
    }
    try {
      const key = getTabStorageKey(tabId);
      const result = await chrome.storage.session.get(key);
      applyFormValues(result[key] || null);
    } catch (error) {
      console.warn("[Human-in-Loop] Failed to load tab draft:", error);
    }
  }

  async function clearTabDraft(tabId) {
    if (tabId === null || !chrome.storage || !chrome.storage.session) {
      return;
    }
    try {
      await chrome.storage.session.remove(getTabStorageKey(tabId));
    } catch (error) {
      console.warn("[Human-in-Loop] Failed to clear tab draft:", error);
    }
  }

  function renderConnectionStatus(payload) {
    if (!payload) {
      isPortalConnected = false;
      ui.connectionBadge.textContent = "Unknown";
      ui.connectionBadge.className = "badge badge-neutral";
      ui.connectionMessage.textContent = "Unable to read tab connection status.";
      setSessionState("disconnected", "Open Bhoomi Service2 to begin.");
      return;
    }

    const tabChanged = payload.tabId !== activeTabId;
    activeTabId = payload.tabId;
    isPortalConnected = payload.status === "connected";

    ui.connectionMessage.textContent = payload.message || "";

    if (payload.status === "connected") {
      ui.connectionBadge.textContent = payload.isOldYearActive
        ? "Connected (Old Year)"
        : "Connected";
      ui.connectionBadge.className = "badge badge-connected";
      setSessionState(
        "idle",
        payload.isOldYearActive
          ? "Bhoomi Old Year tab detected. Enter property details to validate."
          : "Connected to Bhoomi. Select the Old Year tab on the portal."
      );
    } else if (payload.status === "script_not_ready") {
      ui.connectionBadge.textContent = "Reload Tab";
      ui.connectionBadge.className = "badge badge-warn";
      setSessionState(
        "disconnected",
        "Reload the Bhoomi tab so the extension can connect."
      );
    } else {
      ui.connectionBadge.textContent = "Not Connected";
      ui.connectionBadge.className = "badge badge-neutral";
      setSessionState(
        "disconnected",
        "Open https://landrecords.karnataka.gov.in/Service2/ in the active tab."
      );
    }

    if (payload.status !== lastConnectionStatus) {
      appendLog(
        payload.message || "Connection status updated.",
        payload.status === "script_not_ready" ? "warn" : "info"
      );
      lastConnectionStatus = payload.status;
    }

    if (tabChanged) {
      clearValidationErrors();
      void loadTabDraft(activeTabId);
    }
  }

  function requestConnectionStatus() {
    ui.refreshBtn.disabled = true;
    chrome.runtime.sendMessage(
      { type: MSG.GET_CONNECTION_STATUS },
      (response) => {
        ui.refreshBtn.disabled = false;
        if (chrome.runtime.lastError || !response || !response.ok) {
          renderConnectionStatus(null);
          return;
        }
        renderConnectionStatus(response.payload);
      }
    );
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    setSessionState("validating", "Validating property inputs...");

    const { valid, values } = validateForm();
    if (!valid) {
      setSessionState("error", "Fix the highlighted fields before starting.");
      appendLog("Validation failed: missing or invalid property fields.", "error");
      return;
    }

    await saveTabDraft(values);

    if (!isPortalConnected) {
      setSessionState(
        "disconnected",
        "Inputs validated locally. Connect to Bhoomi Service2 to continue."
      );
      appendLog(
        "Property inputs validated locally, but active tab is not connected.",
        "warn"
      );
      return;
    }

    setSessionState(
      "idle",
      "Property inputs validated locally. Automation will be enabled in Stage 4."
    );
    appendLog(
      "Property inputs validated locally (Stage 3 UI only; no portal requests sent)."
    );
  }

  async function handleNewProperty() {
    applyFormValues(null);
    clearValidationErrors();
    renderYearProgress(null, 0, 0);
    updateAutomationButtonsState();
    await clearTabDraft(activeTabId);

    if (isPortalConnected) {
      setSessionState("idle", "Cleared. Enter new property details.");
    } else {
      setSessionState("disconnected", "Cleared. Open Bhoomi Service2 to connect.");
    }
    appendLog("Session reset for a new property.");
  }

  function handleDraftInput() {
    const values = readFormValues();
    void saveTabDraft(values);
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (
      message &&
      message.type === MSG.CONNECTION_STATUS_CHANGED &&
      message.payload
    ) {
      renderConnectionStatus(message.payload);
    }
  });

  ui.refreshBtn.addEventListener("click", requestConnectionStatus);
  ui.propertyForm.addEventListener("submit", handleFormSubmit);
  ui.propertyForm.addEventListener("input", handleDraftInput);
  ui.newPropertyBtn.addEventListener("click", handleNewProperty);
  ui.clearLogBtn.addEventListener("click", () => {
    ui.activityLog.textContent = "";
  });

  document.addEventListener("DOMContentLoaded", () => {
    renderYearProgress(null, 0, 0);
    updateAutomationButtonsState();
    requestConnectionStatus();
  });
})();
