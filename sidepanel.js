(function () {
  "use strict";

  const MSG = Object.freeze({
    GET_CONNECTION_STATUS: "GET_CONNECTION_STATUS",
    CONNECTION_STATUS_CHANGED: "CONNECTION_STATUS_CHANGED",
    GET_DISTRICT_OPTIONS: "GET_DISTRICT_OPTIONS"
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

  const DEPENDENT_SELECTS = Object.freeze([
    { id: "input-taluk", placeholder: "Select District first" },
    { id: "input-hobli", placeholder: "Select Taluk first" },
    { id: "input-village", placeholder: "Select Hobli first" },
    { id: "input-surnoc", placeholder: "Load Property Options first" },
    { id: "input-hissa", placeholder: "Select Surnoc first" },
    { id: "input-period", placeholder: "Select Hissa first" }
  ]);

  const MAX_LOG_ENTRIES = 30;

  const ui = {
    connectionBadge: document.getElementById("connection-badge"),
    connectionMessage: document.getElementById("connection-message"),
    refreshBtn: document.getElementById("refresh-btn"),
    sessionStateBadge: document.getElementById("session-state-badge"),
    sessionStatusText: document.getElementById("session-status-text"),
    propertyForm: document.getElementById("property-form"),
    districtSelect: document.getElementById("input-district"),
    districtError: document.getElementById("error-district"),
    surveyNoInput: document.getElementById("input-survey-no"),
    surveyNoError: document.getElementById("error-surveyNo"),
    loadOptionsBtn: document.getElementById("load-options-btn"),
    startSessionBtn: document.getElementById("start-session-btn"),
    formSummaryError: document.getElementById("form-summary-error"),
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
  let isOldYearTabActive = false;
  let lastConnectionStatus = null;
  let loadedDistricts = [];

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

  function setSelectPlaceholder(selectEl, text, disabled) {
    selectEl.textContent = "";
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = text;
    selectEl.appendChild(opt);
    selectEl.value = "";
    selectEl.disabled = Boolean(disabled);
  }

  function lockDependentControls() {
    for (const item of DEPENDENT_SELECTS) {
      const el = document.getElementById(item.id);
      if (el) {
        setSelectPlaceholder(el, item.placeholder, true);
      }
    }
    // Stage 3.1: Cascading automation and year fetching are not enabled yet.
    ui.loadOptionsBtn.disabled = true;
    ui.startSessionBtn.disabled = true;
    ui.prevYearBtn.disabled = true;
    ui.nextYearBtn.disabled = true;
    ui.retryBtn.disabled = true;
  }

  function clearValidationErrors() {
    ui.districtSelect.classList.remove("input-invalid");
    ui.districtError.textContent = "";
    ui.surveyNoInput.classList.remove("input-invalid");
    ui.surveyNoError.textContent = "";
    ui.formSummaryError.textContent = "";
    ui.formSummaryError.hidden = true;
  }

  function getTabStorageKey(tabId) {
    return "tabDraft_" + tabId;
  }

  function readDraftValues() {
    const selectedIdx = ui.districtSelect.selectedIndex;
    const selectedOption =
      selectedIdx > 0 ? ui.districtSelect.options[selectedIdx] : null;

    return {
      districtIndex: selectedOption ? selectedOption.dataset.portalIndex || "" : "",
      districtValue: selectedOption ? selectedOption.value : "",
      districtText: selectedOption ? selectedOption.textContent : "",
      surveyNo: ui.surveyNoInput.value.trim()
    };
  }

  function applyDraftValues(draft) {
    ui.surveyNoInput.value =
      draft && typeof draft.surveyNo === "string" ? draft.surveyNo : "";

    if (!draft || !draft.districtValue || ui.districtSelect.disabled) {
      ui.districtSelect.selectedIndex = 0;
      return;
    }

    // Match by both exact label and value (and portalIndex when available).
    const options = Array.from(ui.districtSelect.options);
    const matchIndex = options.findIndex((opt, idx) => {
      if (idx === 0) {
        return false;
      }
      const sameValue = opt.value === draft.districtValue;
      const sameText = opt.textContent === draft.districtText;
      if (draft.districtIndex) {
        return (
          sameValue &&
          sameText &&
          opt.dataset.portalIndex === String(draft.districtIndex)
        );
      }
      return sameValue && sameText;
    });

    ui.districtSelect.selectedIndex = matchIndex >= 0 ? matchIndex : 0;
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
      applyDraftValues(null);
      return;
    }
    try {
      const key = getTabStorageKey(tabId);
      const result = await chrome.storage.session.get(key);
      applyDraftValues(result[key] || null);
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

  function populateDistrictSelect(options) {
    ui.districtSelect.textContent = "";

    const placeholderOpt = document.createElement("option");
    placeholderOpt.value = "";
    placeholderOpt.textContent = "Select District";
    ui.districtSelect.appendChild(placeholderOpt);

    for (const opt of options) {
      const optionEl = document.createElement("option");
      optionEl.value = opt.value;
      optionEl.textContent = opt.text;
      optionEl.dataset.portalIndex = String(opt.index);
      ui.districtSelect.appendChild(optionEl);
    }

    ui.districtSelect.disabled = false;
  }

  function loadDistrictOptions() {
    setSelectPlaceholder(ui.districtSelect, "Loading districts...", true);
    clearValidationErrors();
    setSessionState("loading", "Reading District options from Bhoomi...");

    chrome.runtime.sendMessage(
      { type: MSG.GET_DISTRICT_OPTIONS },
      (response) => {
        if (chrome.runtime.lastError || !response) {
          loadedDistricts = [];
          setSelectPlaceholder(ui.districtSelect, "Failed to load districts", true);
          ui.districtError.textContent = "Unable to read District dropdown from portal.";
          setSessionState("error", "Could not read District options from Bhoomi.");
          appendLog("Failed to load District options from portal.", "error");
          return;
        }

        if (!response.ok) {
          loadedDistricts = [];
          const placeholder =
            response.code === "OLD_YEAR_INACTIVE"
              ? "Select Old Year tab on Bhoomi"
              : "Failed to load districts";
          setSelectPlaceholder(ui.districtSelect, placeholder, true);

          if (response.code === "OLD_YEAR_INACTIVE") {
            setSessionState(
              "idle",
              "Connected to Bhoomi. Select the Old Year tab on the portal."
            );
          } else {
            ui.districtError.textContent = response.message || "Error loading districts.";
            setSessionState("error", response.message || "Error loading districts.");
            appendLog(response.message || "Error loading District options.", "error");
          }
          return;
        }

        loadedDistricts = Array.isArray(response.options) ? response.options : [];
        if (loadedDistricts.length === 0) {
          setSelectPlaceholder(ui.districtSelect, "No districts available", true);
          setSessionState("error", "No District options found on Bhoomi.");
          appendLog("District dropdown on Bhoomi had no options.", "warn");
          return;
        }

        populateDistrictSelect(loadedDistricts);
        void loadTabDraft(activeTabId);
        setSessionState(
          "idle",
          "Loaded " + loadedDistricts.length + " districts. Dependent cascading starts in Stage 4."
        );
        appendLog(
          "Loaded " + loadedDistricts.length + " District options (read-only)."
        );
      }
    );
  }

  function renderConnectionStatus(payload) {
    if (!payload) {
      isPortalConnected = false;
      isOldYearTabActive = false;
      ui.connectionBadge.textContent = "Unknown";
      ui.connectionBadge.className = "badge badge-neutral";
      ui.connectionMessage.textContent = "Unable to read tab connection status.";
      setSelectPlaceholder(ui.districtSelect, "Open Bhoomi Service2", true);
      setSessionState("disconnected", "Open Bhoomi Service2 to begin.");
      return;
    }

    const tabChanged = payload.tabId !== activeTabId;
    const oldYearChanged = Boolean(payload.isOldYearActive) !== isOldYearTabActive;
    activeTabId = payload.tabId;
    isPortalConnected = payload.status === "connected";
    isOldYearTabActive = Boolean(payload.isOldYearActive);

    ui.connectionMessage.textContent = payload.message || "";

    if (payload.status === "connected") {
      ui.connectionBadge.textContent = isOldYearTabActive
        ? "Connected (Old Year)"
        : "Connected";
      ui.connectionBadge.className = "badge badge-connected";

      if (isOldYearTabActive) {
        if (
          tabChanged ||
          oldYearChanged ||
          loadedDistricts.length === 0 ||
          ui.districtSelect.disabled
        ) {
          loadDistrictOptions();
        }
      } else {
        loadedDistricts = [];
        setSelectPlaceholder(ui.districtSelect, "Select Old Year tab on Bhoomi", true);
        setSessionState(
          "idle",
          "Connected to Bhoomi. Select the Old Year tab on the portal."
        );
      }
    } else if (payload.status === "script_not_ready") {
      loadedDistricts = [];
      ui.connectionBadge.textContent = "Reload Tab";
      ui.connectionBadge.className = "badge badge-warn";
      setSelectPlaceholder(ui.districtSelect, "Reload Bhoomi tab", true);
      setSessionState(
        "disconnected",
        "Reload the Bhoomi tab so the extension can connect."
      );
    } else {
      loadedDistricts = [];
      ui.connectionBadge.textContent = "Not Connected";
      ui.connectionBadge.className = "badge badge-neutral";
      setSelectPlaceholder(ui.districtSelect, "Open Bhoomi Service2", true);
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

    if (tabChanged && (!isPortalConnected || !isOldYearTabActive)) {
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

  function validateSurveyNumberInput() {
    const raw = ui.surveyNoInput.value.trim();
    if (!raw) {
      ui.surveyNoInput.classList.remove("input-invalid");
      ui.surveyNoError.textContent = "";
      return;
    }
    if (!/^\d+$/.test(raw) || Number(raw) <= 0) {
      ui.surveyNoInput.classList.add("input-invalid");
      ui.surveyNoError.textContent = "Enter a valid positive survey number.";
      return;
    }
    ui.surveyNoInput.classList.remove("input-invalid");
    ui.surveyNoError.textContent = "";
  }

  async function handleNewProperty() {
    if (!ui.districtSelect.disabled) {
      ui.districtSelect.selectedIndex = 0;
    }
    ui.surveyNoInput.value = "";
    clearValidationErrors();
    lockDependentControls();
    renderYearProgress(null, 0, 0);
    await clearTabDraft(activeTabId);

    if (isPortalConnected && isOldYearTabActive) {
      setSessionState("idle", "Cleared. Select District to begin.");
    } else if (isPortalConnected) {
      setSessionState("idle", "Cleared. Select the Old Year tab on the portal.");
    } else {
      setSessionState("disconnected", "Cleared. Open Bhoomi Service2 to connect.");
    }
    appendLog("Session reset for a new property.");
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
  ui.districtSelect.addEventListener("change", () => {
    void saveTabDraft(readDraftValues());
  });
  ui.surveyNoInput.addEventListener("input", () => {
    validateSurveyNumberInput();
    void saveTabDraft(readDraftValues());
  });
  ui.propertyForm.addEventListener("submit", (event) => {
    event.preventDefault();
  });
  ui.newPropertyBtn.addEventListener("click", handleNewProperty);
  ui.clearLogBtn.addEventListener("click", () => {
    ui.activityLog.textContent = "";
  });

  document.addEventListener("DOMContentLoaded", () => {
    lockDependentControls();
    renderYearProgress(null, 0, 0);
    requestConnectionStatus();
  });
})();
