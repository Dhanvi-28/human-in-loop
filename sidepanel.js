(function () {
  "use strict";

  const MSG = Object.freeze({
    GET_CONNECTION_STATUS: "GET_CONNECTION_STATUS",
    CONNECTION_STATUS_CHANGED: "CONNECTION_STATUS_CHANGED",
    GET_DISTRICT_OPTIONS: "GET_DISTRICT_OPTIONS",
    SELECT_DISTRICT: "SELECT_DISTRICT",
    SELECT_TALUK: "SELECT_TALUK",
    SELECT_HOBLI: "SELECT_HOBLI",
    SELECT_VILLAGE: "SELECT_VILLAGE",
    LOAD_PROPERTY_OPTIONS: "LOAD_PROPERTY_OPTIONS",
    SELECT_SURNOC: "SELECT_SURNOC",
    SELECT_HISSA: "SELECT_HISSA",
    SELECT_PERIOD: "SELECT_PERIOD",
    VALIDATE_AND_SELECT_YEAR: "VALIDATE_AND_SELECT_YEAR",
    VALIDATE_SESSION_STATE: "VALIDATE_SESSION_STATE",
    EXECUTE_YEAR_FETCH: "EXECUTE_YEAR_FETCH",
    RESET_MOCK_PORTAL: "RESET_MOCK_PORTAL"
  });

  const SESSION_STATES = Object.freeze({
    idle: { label: "Idle", className: "state-idle" },
    validating: { label: "Validating", className: "state-validating" },
    configuring: { label: "Configuring property", className: "state-configuring" },
    loading: { label: "Loading", className: "state-loading" },
    selecting_year: { label: "Selecting Year", className: "state-configuring" },
    ready: { label: "Ready to Fetch", className: "state-ready" },
    fetching: { label: "Fetching Records", className: "state-fetching" },
    awaiting_review: { label: "Awaiting Human Review", className: "state-paused" },
    no_records: { label: "No Records Available", className: "state-no-records" },
    paused: { label: "Paused for human review", className: "state-paused" },
    completed: { label: "Completed", className: "state-completed" },
    error: { label: "Error", className: "state-error" },
    disconnected: { label: "Disconnected", className: "state-disconnected" }
  });

  const DOWNSTREAM_AFTER_DISTRICT = Object.freeze([
    { id: "input-taluk", placeholder: "Select District first" },
    { id: "input-hobli", placeholder: "Select Taluk first" },
    { id: "input-village", placeholder: "Select Hobli first" },
    { id: "input-surnoc", placeholder: "Load Property Options first" },
    { id: "input-hissa", placeholder: "Select Surnoc first" },
    { id: "input-period", placeholder: "Select Hissa first" }
  ]);

  const DOWNSTREAM_AFTER_TALUK = Object.freeze(
    DOWNSTREAM_AFTER_DISTRICT.slice(1)
  );

  const DOWNSTREAM_AFTER_HOBLI = Object.freeze(
    DOWNSTREAM_AFTER_DISTRICT.slice(2)
  );

  const DOWNSTREAM_AFTER_VILLAGE = Object.freeze(
    DOWNSTREAM_AFTER_DISTRICT.slice(3)
  );

  const DOWNSTREAM_AFTER_SURNOC = Object.freeze(
    DOWNSTREAM_AFTER_DISTRICT.slice(4)
  );

  const DOWNSTREAM_AFTER_HISSA = Object.freeze(
    DOWNSTREAM_AFTER_DISTRICT.slice(5)
  );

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
    talukSelect: document.getElementById("input-taluk"),
    talukError: document.getElementById("error-taluk"),
    hobliSelect: document.getElementById("input-hobli"),
    hobliError: document.getElementById("error-hobli"),
    villageSelect: document.getElementById("input-village"),
    villageError: document.getElementById("error-village"),
    surnocSelect: document.getElementById("input-surnoc"),
    surnocError: document.getElementById("error-surnoc"),
    hissaSelect: document.getElementById("input-hissa"),
    hissaError: document.getElementById("error-hissa"),
    periodSelect: document.getElementById("input-period"),
    periodError: document.getElementById("error-period"),
    surveyNoInput: document.getElementById("input-survey-no"),
    surveyNoError: document.getElementById("error-surveyNo"),
    loadOptionsBtn: document.getElementById("load-options-btn"),
    startSessionBtn: document.getElementById("start-session-btn"),
    formSummaryError: document.getElementById("form-summary-error"),
    yearPosition: document.getElementById("year-position"),
    currentYearValue: document.getElementById("current-year-value"),
    fetchedProgress: document.getElementById("fetched-progress"),
    processedProgress: document.getElementById("processed-progress"),
    noRecordsCount: document.getElementById("no-records-count"),
    failedCount: document.getElementById("failed-count"),
    unresolvedCount: document.getElementById("unresolved-count"),
    completionSummary: document.getElementById("completion-summary"),
    completionSummaryText: document.getElementById("completion-summary-text"),
    yearProgressBar: document.getElementById("year-progress-bar"),
    yearProgressFill: document.getElementById("year-progress-fill"),
    availableYearsSummary: document.getElementById("available-years-summary"),
    availableYearsList: document.getElementById("available-years-list"),
    prevYearBtn: document.getElementById("prev-year-btn"),
    nextYearBtn: document.getElementById("next-year-btn"),
    retryBtn: document.getElementById("retry-btn"),
    newPropertyBtn: document.getElementById("new-property-btn"),
    finishSessionBtn: document.getElementById("finish-session-btn"),
    activityLog: document.getElementById("activity-log"),
    clearLogBtn: document.getElementById("clear-log-btn")
  };

  let activeTabId = null;
  let lastPageInstanceId = null;
  let portalMode = null;
  let isPortalConnected = false;
  let isOldYearTabActive = false;
  let lastConnectionStatus = null;
  let loadedDistricts = [];
  let loadedTaluks = [];
  let loadedHoblis = [];
  let loadedVillages = [];
  let loadedSurnocs = [];
  let loadedHissas = [];
  let loadedPeriods = [];
  let loadedYears = [];
  let activeSession = null;
  let isVillageSynchronized = false;
  let isOperationBusy = false;
  let latestDistrictRequestId = 0;
  let latestTalukRequestId = 0;
  let latestHobliRequestId = 0;
  let latestVillageRequestId = 0;
  let latestGoRequestId = 0;
  let latestSurnocRequestId = 0;
  let latestHissaRequestId = 0;
  let latestPeriodRequestId = 0;
  let latestFetchRequestId = 0;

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

  function computeSessionMetrics(session) {
    if (!session) {
      return {
        total: 0,
        fetched: 0,
        noRecords: 0,
        failed: 0,
        processed: 0,
        unresolved: 0
      };
    }
    const total = session.totalYears || 0;
    const fetchedKeys = Array.isArray(session.fetchedYearKeys)
      ? session.fetchedYearKeys
      : [];
    const noRecordKeys = Array.isArray(session.noRecordYearKeys)
      ? session.noRecordYearKeys
      : [];
    const failedKeys = Array.isArray(session.failedYearKeys)
      ? session.failedYearKeys
      : [];
    const processedSet = new Set(fetchedKeys.concat(noRecordKeys));
    const processed = processedSet.size;
    return {
      total,
      fetched: fetchedKeys.length,
      noRecords: noRecordKeys.length,
      failed: failedKeys.length,
      processed,
      unresolved: Math.max(0, total - processed)
    };
  }

  function renderYearProgress(currentYear, position, total, metrics = null) {
    const m = metrics || {
      fetched: 0,
      noRecords: 0,
      failed: 0,
      processed: 0,
      unresolved: total
    };
    ui.currentYearValue.textContent = currentYear || "—";
    ui.yearPosition.textContent = position + " of " + total;
    ui.fetchedProgress.textContent = m.fetched + " of " + total;
    ui.processedProgress.textContent = m.processed + " of " + total;
    ui.noRecordsCount.textContent = "No records: " + m.noRecords;
    ui.failedCount.textContent = "Failed: " + m.failed;
    ui.unresolvedCount.textContent = "Unresolved: " + m.unresolved;
    const percent = total > 0 ? Math.round((m.processed / total) * 100) : 0;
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

  function populateSelectOptions(selectEl, placeholderText, options) {
    selectEl.textContent = "";

    const placeholderOpt = document.createElement("option");
    placeholderOpt.value = "";
    placeholderOpt.textContent = placeholderText;
    selectEl.appendChild(placeholderOpt);

    for (const opt of options) {
      const optionEl = document.createElement("option");
      optionEl.value = opt.value;
      optionEl.textContent = opt.text;
      optionEl.dataset.portalIndex = String(opt.index);
      selectEl.appendChild(optionEl);
    }

    selectEl.selectedIndex = 0;
    selectEl.disabled = false;
  }

  function renderAvailableYears(
    years,
    activeIndex = -1,
    fetchedKeys = [],
    noRecordKeys = [],
    failedKeys = []
  ) {
    ui.availableYearsList.textContent = "";

    if (!Array.isArray(years) || years.length === 0) {
      ui.availableYearsSummary.textContent = "None loaded";
      return;
    }

    const first = years[0].text;
    const last = years[years.length - 1].text;
    const countLabel = years.length === 1 ? "1 year" : years.length + " years";
    ui.availableYearsSummary.textContent =
      years.length === 1
        ? countLabel + " (" + first + ")"
        : countLabel + " (" + first + " to " + last + ")";

    years.forEach((item, idx) => {
      const pill = document.createElement("span");
      const key = item.value + "|" + item.text;
      let cls = "year-pill";
      if (idx === activeIndex) {
        cls += " year-pill-active";
      } else if (failedKeys.includes(key)) {
        cls += " year-pill-failed";
      } else if (fetchedKeys.includes(key)) {
        cls += " year-pill-fetched";
      } else if (noRecordKeys.includes(key)) {
        cls += " year-pill-empty";
      }
      pill.className = cls;
      pill.textContent = item.text;
      ui.availableYearsList.appendChild(pill);
    });
  }

  function clearDownstreamControls(selectList = DOWNSTREAM_AFTER_DISTRICT) {
    if (selectList === DOWNSTREAM_AFTER_DISTRICT) {
      loadedTaluks = [];
      loadedHoblis = [];
      loadedVillages = [];
      isVillageSynchronized = false;
      loadedSurnocs = [];
      loadedHissas = [];
    } else if (selectList === DOWNSTREAM_AFTER_TALUK) {
      loadedHoblis = [];
      loadedVillages = [];
      isVillageSynchronized = false;
      loadedSurnocs = [];
      loadedHissas = [];
    } else if (selectList === DOWNSTREAM_AFTER_HOBLI) {
      loadedVillages = [];
      isVillageSynchronized = false;
      loadedSurnocs = [];
      loadedHissas = [];
    } else if (selectList === DOWNSTREAM_AFTER_VILLAGE) {
      loadedSurnocs = [];
      loadedHissas = [];
    } else if (selectList === DOWNSTREAM_AFTER_SURNOC) {
      loadedHissas = [];
    }
    loadedPeriods = [];
    loadedYears = [];
    renderAvailableYears([]);

    for (const item of selectList) {
      const el = document.getElementById(item.id);
      if (el) {
        setSelectPlaceholder(el, item.placeholder, true);
      }
    }
    updateLoadOptionsButtonState();
    updateStartSessionButtonState();
    ui.prevYearBtn.disabled = true;
    ui.nextYearBtn.disabled = true;
    ui.retryBtn.disabled = true;
    ui.finishSessionBtn.disabled = true;
    ui.completionSummary.hidden = true;
  }

  function isSurveyNumberValid() {
    const raw = ui.surveyNoInput.value.trim();
    return /^\d+$/.test(raw) && Number(raw) > 0;
  }

  function updateLoadOptionsButtonState() {
    const hasLocation =
      Boolean(readSelectedOptionMeta(ui.districtSelect)) &&
      Boolean(readSelectedOptionMeta(ui.talukSelect)) &&
      Boolean(readSelectedOptionMeta(ui.hobliSelect)) &&
      Boolean(readSelectedOptionMeta(ui.villageSelect)) &&
      isVillageSynchronized;

    ui.loadOptionsBtn.disabled = !(
      portalMode === "mock" &&
      hasLocation &&
      isSurveyNumberValid() &&
      !isOperationBusy &&
      !activeSession
    );
  }

  function updateStartSessionButtonState() {
    const hasCompleteProperty =
      Boolean(readSelectedOptionMeta(ui.districtSelect)) &&
      Boolean(readSelectedOptionMeta(ui.talukSelect)) &&
      Boolean(readSelectedOptionMeta(ui.hobliSelect)) &&
      Boolean(readSelectedOptionMeta(ui.villageSelect)) &&
      isVillageSynchronized &&
      isSurveyNumberValid() &&
      Boolean(readSelectedOptionMeta(ui.surnocSelect)) &&
      Boolean(readSelectedOptionMeta(ui.hissaSelect)) &&
      Boolean(readSelectedOptionMeta(ui.periodSelect));

    ui.startSessionBtn.disabled = !(
      portalMode === "mock" &&
      hasCompleteProperty &&
      loadedYears.length > 0 &&
      !isOperationBusy &&
      !activeSession
    );
  }

  function setPropertyControlsLocked(locked) {
    ui.districtSelect.disabled = locked;
    ui.talukSelect.disabled = locked;
    ui.hobliSelect.disabled = locked;
    ui.villageSelect.disabled = locked;
    ui.surveyNoInput.disabled = locked;
    ui.surnocSelect.disabled = locked;
    ui.hissaSelect.disabled = locked;
    ui.periodSelect.disabled = locked;
    updateLoadOptionsButtonState();
    updateStartSessionButtonState();
  }

  function clearValidationErrors() {
    ui.districtSelect.classList.remove("input-invalid");
    ui.districtError.textContent = "";
    ui.talukSelect.classList.remove("input-invalid");
    ui.talukError.textContent = "";
    ui.hobliSelect.classList.remove("input-invalid");
    ui.hobliError.textContent = "";
    ui.villageSelect.classList.remove("input-invalid");
    ui.villageError.textContent = "";
    ui.surnocSelect.classList.remove("input-invalid");
    ui.surnocError.textContent = "";
    ui.hissaSelect.classList.remove("input-invalid");
    ui.hissaError.textContent = "";
    ui.periodSelect.classList.remove("input-invalid");
    ui.periodError.textContent = "";
    ui.surveyNoInput.classList.remove("input-invalid");
    ui.surveyNoError.textContent = "";
    ui.formSummaryError.textContent = "";
    ui.formSummaryError.hidden = true;
  }

  function getTabStorageKey(tabId) {
    return "tabDraft_" + tabId;
  }

  function getTabSessionKey(tabId) {
    return "tabSession_" + tabId;
  }

  async function saveTabSession(session) {
    if (!session || session.tabId === null || !chrome.storage || !chrome.storage.session) {
      return;
    }
    try {
      await chrome.storage.session.set({
        [getTabSessionKey(session.tabId)]: session
      });
    } catch (error) {
      console.warn("[Human-in-Loop] Failed to save tab session:", error);
    }
  }

  async function loadTabSession(tabId) {
    if (tabId === null || !chrome.storage || !chrome.storage.session) {
      return null;
    }
    try {
      const key = getTabSessionKey(tabId);
      const result = await chrome.storage.session.get(key);
      return result[key] || null;
    } catch (error) {
      console.warn("[Human-in-Loop] Failed to load tab session:", error);
      return null;
    }
  }

  async function clearTabSession(tabId) {
    if (tabId === null || !chrome.storage || !chrome.storage.session) {
      return;
    }
    try {
      await chrome.storage.session.remove(getTabSessionKey(tabId));
    } catch (error) {
      console.warn("[Human-in-Loop] Failed to clear tab session:", error);
    }
  }

  function readSelectedOptionMeta(selectEl) {
    const idx = selectEl.selectedIndex;
    if (idx <= 0) {
      return null;
    }
    const opt = selectEl.options[idx];
    const portalIndex = Number(opt.dataset.portalIndex);
    if (!Number.isInteger(portalIndex) || portalIndex <= 0) {
      return null;
    }
    return {
      index: portalIndex,
      text: (opt.textContent || "").trim(),
      value: opt.value
    };
  }

  function findMatchingOptionIndex(selectEl, savedMeta) {
    if (!savedMeta || !savedMeta.value) {
      return 0;
    }
    const options = Array.from(selectEl.options);
    const match = options.findIndex((opt, idx) => {
      if (idx === 0) {
        return false;
      }
      return (
        opt.value === savedMeta.value &&
        (opt.textContent || "").trim() === savedMeta.text &&
        opt.dataset.portalIndex === String(savedMeta.index)
      );
    });
    return match >= 0 ? match : 0;
  }

  function readDraftValues() {
    return {
      district: readSelectedOptionMeta(ui.districtSelect),
      taluk: readSelectedOptionMeta(ui.talukSelect),
      hobli: readSelectedOptionMeta(ui.hobliSelect),
      village: readSelectedOptionMeta(ui.villageSelect),
      surveyNo: ui.surveyNoInput.value.trim()
    };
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
      ui.districtSelect.selectedIndex = 0;
      ui.surveyNoInput.value = "";
      return null;
    }
    try {
      const key = getTabStorageKey(tabId);
      const result = await chrome.storage.session.get(key);
      const draft = result[key] || null;
      ui.surveyNoInput.value =
        draft && typeof draft.surveyNo === "string" ? draft.surveyNo : "";
      if (!ui.districtSelect.disabled && draft && draft.district) {
        ui.districtSelect.selectedIndex = findMatchingOptionIndex(
          ui.districtSelect,
          draft.district
        );
      } else {
        ui.districtSelect.selectedIndex = 0;
      }
      return draft;
    } catch (error) {
      console.warn("[Human-in-Loop] Failed to load tab draft:", error);
      return null;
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

  function loadDistrictOptions(shouldRestoreDraft = false, invalidatedMessage = null) {
    setSelectPlaceholder(ui.districtSelect, "Loading districts...", true);
    clearDownstreamControls(DOWNSTREAM_AFTER_DISTRICT);
    clearValidationErrors();
    if (!invalidatedMessage) {
      setSessionState("loading", "Reading District options...");
    }

    chrome.runtime.sendMessage(
      { type: MSG.GET_DISTRICT_OPTIONS },
      (response) => {
        if (chrome.runtime.lastError || !response) {
          loadedDistricts = [];
          setSelectPlaceholder(ui.districtSelect, "Failed to load districts", true);
          ui.districtError.textContent = "Unable to read District dropdown.";
          setSessionState("error", "Could not read District options.");
          appendLog("Failed to load District options.", "error");
          return;
        }

        if (!response.ok) {
          loadedDistricts = [];
          const placeholder =
            response.code === "OLD_YEAR_INACTIVE"
              ? "Select Old Year tab on portal"
              : "Failed to load districts";
          setSelectPlaceholder(ui.districtSelect, placeholder, true);

          if (response.code === "OLD_YEAR_INACTIVE") {
            setSessionState("idle", "Select the Old Year tab on the portal.");
          } else {
            ui.districtError.textContent =
              response.message || "Error loading districts.";
            setSessionState("error", response.message || "Error loading districts.");
            appendLog(response.message || "Error loading District options.", "error");
          }
          return;
        }

        loadedDistricts = Array.isArray(response.options) ? response.options : [];
        if (loadedDistricts.length === 0) {
          setSelectPlaceholder(ui.districtSelect, "No districts available", true);
          setSessionState("error", "No District options found.");
          appendLog("District dropdown had no options.", "warn");
          return;
        }

        populateSelectOptions(
          ui.districtSelect,
          "Select District",
          loadedDistricts
        );
        if (shouldRestoreDraft) {
          void loadTabDraft(activeTabId);
        }

        if (invalidatedMessage) {
          setSessionState("error", invalidatedMessage);
        } else {
          const suffix =
            portalMode === "mock"
              ? "Select District to load Taluk options."
              : "Live automation disabled until portal permission is confirmed.";
          setSessionState(
            "idle",
            "Loaded " + loadedDistricts.length + " districts. " + suffix
          );
        }
        appendLog(
          "Loaded " + loadedDistricts.length + " District options (read-only)."
        );
      }
    );
  }

  function handleDistrictChange() {
    clearValidationErrors();
    clearDownstreamControls(DOWNSTREAM_AFTER_DISTRICT);
    latestTalukRequestId += 1;
    latestHobliRequestId += 1;
    latestVillageRequestId += 1;
    latestGoRequestId += 1;
    latestSurnocRequestId += 1;
    latestHissaRequestId += 1;
    latestPeriodRequestId += 1;

    const selected = readSelectedOptionMeta(ui.districtSelect);
    void saveTabDraft(readDraftValues());

    if (!selected) {
      latestDistrictRequestId += 1;
      setSessionState("idle", "Select District to continue.");
      return;
    }

    if (portalMode !== "mock") {
      setSessionState(
        "idle",
        "Live portal automation is disabled until permission is confirmed."
      );
      appendLog(
        "District selected locally; live Bhoomi automation is disabled.",
        "warn"
      );
      return;
    }

    latestDistrictRequestId += 1;
    const requestId = latestDistrictRequestId;
    const targetTabId = activeTabId;

    ui.districtSelect.disabled = true;
    setSelectPlaceholder(ui.talukSelect, "Loading taluks...", true);
    setSessionState(
      "configuring",
      "Selecting District and waiting for Taluk options..."
    );

    chrome.runtime.sendMessage(
      {
        type: MSG.SELECT_DISTRICT,
        tabId: targetTabId,
        payload: {
          requestId,
          index: selected.index,
          text: selected.text,
          value: selected.value
        }
      },
      (response) => {
        if (requestId !== latestDistrictRequestId || targetTabId !== activeTabId) {
          return;
        }

        ui.districtSelect.disabled = false;

        if (chrome.runtime.lastError || !response) {
          setSelectPlaceholder(ui.talukSelect, "Failed to load taluks", true);
          ui.talukError.textContent = "Failed to communicate with mock page.";
          setSessionState("error", "Could not load Taluk options.");
          appendLog("District-to-Taluk update failed (no response).", "error");
          return;
        }

        if (!response.ok) {
          setSelectPlaceholder(ui.talukSelect, "Taluk load failed", true);
          ui.talukError.textContent = response.message || "Taluk update failed.";
          setSessionState("error", response.message || "Taluk update failed.");
          appendLog(response.message || "Taluk update failed.", "error");
          return;
        }

        loadedTaluks = Array.isArray(response.talukOptions)
          ? response.talukOptions
          : [];

        if (loadedTaluks.length === 0) {
          setSelectPlaceholder(ui.talukSelect, "No taluks available", true);
          setSessionState("error", "No Taluk options returned for District.");
          appendLog("No Taluk options returned for selected District.", "warn");
          return;
        }

        populateSelectOptions(ui.talukSelect, "Select Taluk", loadedTaluks);
        setSessionState(
          "idle",
          "Loaded " + loadedTaluks.length + " Taluk options. Select Taluk."
        );
        appendLog(
          "Selected District '" +
            selected.text +
            "' and loaded " +
            loadedTaluks.length +
            " Taluk options."
        );
      }
    );
  }

  function handleTalukChange() {
    clearValidationErrors();
    clearDownstreamControls(DOWNSTREAM_AFTER_TALUK);
    latestHobliRequestId += 1;
    latestVillageRequestId += 1;
    latestGoRequestId += 1;
    latestSurnocRequestId += 1;
    latestHissaRequestId += 1;
    latestPeriodRequestId += 1;

    const selectedDistrict = readSelectedOptionMeta(ui.districtSelect);
    const selectedTaluk = readSelectedOptionMeta(ui.talukSelect);
    void saveTabDraft(readDraftValues());

    if (!selectedTaluk) {
      latestTalukRequestId += 1;
      setSessionState("idle", "Select Taluk to load Hobli options.");
      return;
    }

    if (!selectedDistrict) {
      setSessionState("error", "Select a valid District before selecting Taluk.");
      ui.districtError.textContent = "District is required.";
      return;
    }

    if (portalMode !== "mock") {
      setSessionState(
        "idle",
        "Live portal automation is disabled until permission is confirmed."
      );
      return;
    }

    latestTalukRequestId += 1;
    const requestId = latestTalukRequestId;
    const targetTabId = activeTabId;

    ui.districtSelect.disabled = true;
    ui.talukSelect.disabled = true;
    setSelectPlaceholder(ui.hobliSelect, "Loading hoblis...", true);
    setSessionState(
      "configuring",
      "Selecting Taluk and waiting for Hobli options..."
    );

    chrome.runtime.sendMessage(
      {
        type: MSG.SELECT_TALUK,
        tabId: targetTabId,
        payload: {
          requestId,
          district: selectedDistrict,
          taluk: selectedTaluk
        }
      },
      (response) => {
        if (requestId !== latestTalukRequestId || targetTabId !== activeTabId) {
          return;
        }

        ui.districtSelect.disabled = false;
        ui.talukSelect.disabled = false;

        if (chrome.runtime.lastError || !response) {
          setSelectPlaceholder(ui.hobliSelect, "Failed to load hoblis", true);
          ui.hobliError.textContent = "Failed to communicate with mock page.";
          setSessionState("error", "Could not load Hobli options.");
          appendLog("Taluk-to-Hobli update failed (no response).", "error");
          return;
        }

        if (!response.ok) {
          setSelectPlaceholder(ui.hobliSelect, "Hobli load failed", true);
          ui.hobliError.textContent = response.message || "Hobli update failed.";
          setSessionState("error", response.message || "Hobli update failed.");
          appendLog(response.message || "Hobli update failed.", "error");
          return;
        }

        loadedHoblis = Array.isArray(response.hobliOptions)
          ? response.hobliOptions
          : [];

        if (loadedHoblis.length === 0) {
          setSelectPlaceholder(ui.hobliSelect, "No hoblis available", true);
          setSessionState("error", "No Hobli options returned for Taluk.");
          appendLog("No Hobli options returned for selected Taluk.", "warn");
          return;
        }

        populateSelectOptions(ui.hobliSelect, "Select Hobli", loadedHoblis);
        setSessionState(
          "idle",
          "Loaded " + loadedHoblis.length + " Hobli options. Select Hobli."
        );
        appendLog(
          "Selected Taluk '" +
            selectedTaluk.text +
            "' and loaded " +
            loadedHoblis.length +
            " Hobli options."
        );
      }
    );
  }

  function handleHobliChange() {
    clearValidationErrors();
    clearDownstreamControls(DOWNSTREAM_AFTER_HOBLI);
    latestVillageRequestId += 1;
    latestGoRequestId += 1;
    latestSurnocRequestId += 1;
    latestHissaRequestId += 1;
    latestPeriodRequestId += 1;

    const selectedDistrict = readSelectedOptionMeta(ui.districtSelect);
    const selectedTaluk = readSelectedOptionMeta(ui.talukSelect);
    const selectedHobli = readSelectedOptionMeta(ui.hobliSelect);
    void saveTabDraft(readDraftValues());

    if (!selectedHobli) {
      latestHobliRequestId += 1;
      setSessionState("idle", "Select Hobli to load Village options.");
      return;
    }

    if (!selectedDistrict || !selectedTaluk) {
      setSessionState("error", "Select District and Taluk before selecting Hobli.");
      return;
    }

    if (portalMode !== "mock") {
      setSessionState(
        "idle",
        "Live portal automation is disabled until permission is confirmed."
      );
      return;
    }

    latestHobliRequestId += 1;
    const requestId = latestHobliRequestId;
    const targetTabId = activeTabId;

    ui.districtSelect.disabled = true;
    ui.talukSelect.disabled = true;
    ui.hobliSelect.disabled = true;
    setSelectPlaceholder(ui.villageSelect, "Loading villages...", true);
    setSessionState(
      "configuring",
      "Selecting Hobli and waiting for Village options..."
    );

    chrome.runtime.sendMessage(
      {
        type: MSG.SELECT_HOBLI,
        tabId: targetTabId,
        payload: {
          requestId,
          district: selectedDistrict,
          taluk: selectedTaluk,
          hobli: selectedHobli
        }
      },
      (response) => {
        if (requestId !== latestHobliRequestId || targetTabId !== activeTabId) {
          return;
        }

        ui.districtSelect.disabled = false;
        ui.talukSelect.disabled = false;
        ui.hobliSelect.disabled = false;

        if (chrome.runtime.lastError || !response) {
          setSelectPlaceholder(ui.villageSelect, "Failed to load villages", true);
          ui.villageError.textContent = "Failed to communicate with mock page.";
          setSessionState("error", "Could not load Village options.");
          appendLog("Hobli-to-Village update failed (no response).", "error");
          return;
        }

        if (!response.ok) {
          setSelectPlaceholder(ui.villageSelect, "Village load failed", true);
          ui.villageError.textContent =
            response.message || "Village update failed.";
          setSessionState("error", response.message || "Village update failed.");
          appendLog(response.message || "Village update failed.", "error");
          return;
        }

        loadedVillages = Array.isArray(response.villageOptions)
          ? response.villageOptions
          : [];

        if (loadedVillages.length === 0) {
          setSelectPlaceholder(ui.villageSelect, "No villages available", true);
          setSessionState("error", "No Village options returned for Hobli.");
          appendLog("No Village options returned for selected Hobli.", "warn");
          return;
        }

        populateSelectOptions(ui.villageSelect, "Select Village", loadedVillages);
        setSessionState(
          "idle",
          "Loaded " +
            loadedVillages.length +
            " Village options. Select Village."
        );
        appendLog(
          "Selected Hobli '" +
            selectedHobli.text +
            "' and loaded " +
            loadedVillages.length +
            " Village options."
        );
      }
    );
  }

  function handleVillageChange() {
    clearValidationErrors();
    isVillageSynchronized = false;
    latestGoRequestId += 1;
    clearDownstreamControls(DOWNSTREAM_AFTER_VILLAGE);

    const selectedDistrict = readSelectedOptionMeta(ui.districtSelect);
    const selectedTaluk = readSelectedOptionMeta(ui.talukSelect);
    const selectedHobli = readSelectedOptionMeta(ui.hobliSelect);
    const selectedVillage = readSelectedOptionMeta(ui.villageSelect);
    void saveTabDraft(readDraftValues());

    if (!selectedVillage) {
      latestVillageRequestId += 1;
      updateLoadOptionsButtonState();
      setSessionState("idle", "Select Village to continue.");
      return;
    }

    if (!selectedDistrict || !selectedTaluk || !selectedHobli) {
      setSessionState(
        "error",
        "Select District, Taluk, and Hobli before selecting Village."
      );
      return;
    }

    if (portalMode !== "mock") {
      setSessionState(
        "idle",
        "Live portal automation is disabled until permission is confirmed."
      );
      return;
    }

    latestVillageRequestId += 1;
    const requestId = latestVillageRequestId;
    const targetTabId = activeTabId;

    isOperationBusy = true;
    ui.districtSelect.disabled = true;
    ui.talukSelect.disabled = true;
    ui.hobliSelect.disabled = true;
    ui.villageSelect.disabled = true;
    updateLoadOptionsButtonState();
    setSessionState("configuring", "Synchronizing Village with mock page...");

    chrome.runtime.sendMessage(
      {
        type: MSG.SELECT_VILLAGE,
        tabId: targetTabId,
        payload: {
          requestId,
          district: selectedDistrict,
          taluk: selectedTaluk,
          hobli: selectedHobli,
          village: selectedVillage
        }
      },
      (response) => {
        if (requestId !== latestVillageRequestId || targetTabId !== activeTabId) {
          return;
        }

        isOperationBusy = false;
        ui.districtSelect.disabled = false;
        ui.talukSelect.disabled = false;
        ui.hobliSelect.disabled = false;
        ui.villageSelect.disabled = false;

        if (chrome.runtime.lastError || !response || !response.ok) {
          const msg =
            (response && response.message) || "Failed to synchronize Village.";
          ui.villageError.textContent = msg;
          setSessionState("error", msg);
          appendLog(msg, "error");
          updateLoadOptionsButtonState();
          return;
        }

        isVillageSynchronized = true;
        updateLoadOptionsButtonState();
        setSessionState(
          "idle",
          "Village synchronized. Enter Survey Number and click Load Property Options."
        );
        appendLog("Selected Village '" + selectedVillage.text + "'.");
      }
    );
  }

  function handleLoadPropertyOptions() {
    clearValidationErrors();

    if (isOperationBusy) {
      return;
    }

    const selectedDistrict = readSelectedOptionMeta(ui.districtSelect);
    const selectedTaluk = readSelectedOptionMeta(ui.talukSelect);
    const selectedHobli = readSelectedOptionMeta(ui.hobliSelect);
    const selectedVillage = readSelectedOptionMeta(ui.villageSelect);
    const surveyNo = ui.surveyNoInput.value.trim();

    if (
      !selectedDistrict ||
      !selectedTaluk ||
      !selectedHobli ||
      !selectedVillage ||
      !isVillageSynchronized
    ) {
      setSessionState(
        "error",
        "Complete all location selections before loading property options."
      );
      return;
    }

    if (!isSurveyNumberValid()) {
      ui.surveyNoInput.classList.add("input-invalid");
      ui.surveyNoError.textContent = "Enter a valid positive survey number.";
      setSessionState("error", "Enter a valid numeric Survey Number.");
      return;
    }

    if (portalMode !== "mock") {
      setSessionState(
        "idle",
        "Live portal automation is disabled until permission is confirmed."
      );
      return;
    }

    clearDownstreamControls(DOWNSTREAM_AFTER_VILLAGE);
    latestGoRequestId += 1;
    latestSurnocRequestId += 1;
    latestHissaRequestId += 1;
    latestPeriodRequestId += 1;
    const requestId = latestGoRequestId;
    const targetTabId = activeTabId;

    isOperationBusy = true;
    ui.districtSelect.disabled = true;
    ui.talukSelect.disabled = true;
    ui.hobliSelect.disabled = true;
    ui.villageSelect.disabled = true;
    ui.surveyNoInput.disabled = true;
    updateLoadOptionsButtonState();
    setSelectPlaceholder(ui.surnocSelect, "Loading surnocs...", true);
    setSessionState(
      "loading",
      "Submitting Survey Number and clicking Go on mock page..."
    );

    chrome.runtime.sendMessage(
      {
        type: MSG.LOAD_PROPERTY_OPTIONS,
        tabId: targetTabId,
        payload: {
          requestId,
          district: selectedDistrict,
          taluk: selectedTaluk,
          hobli: selectedHobli,
          village: selectedVillage,
          surveyNo
        }
      },
      (response) => {
        if (requestId !== latestGoRequestId || targetTabId !== activeTabId) {
          return;
        }

        isOperationBusy = false;
        ui.districtSelect.disabled = false;
        ui.talukSelect.disabled = false;
        ui.hobliSelect.disabled = false;
        ui.villageSelect.disabled = false;
        ui.surveyNoInput.disabled = false;
        updateLoadOptionsButtonState();

        if (chrome.runtime.lastError || !response) {
          setSelectPlaceholder(ui.surnocSelect, "Surnoc load failed", true);
          ui.surnocError.textContent = "Failed to communicate with mock page.";
          setSessionState("error", "Could not load Surnoc options.");
          appendLog("GO operation failed (no response).", "error");
          return;
        }

        if (!response.ok) {
          const unavailable = response.code === "PROPERTY_UNAVAILABLE";
          setSelectPlaceholder(
            ui.surnocSelect,
            unavailable ? "No Surnoc records found" : "Surnoc load failed",
            true
          );
          ui.surnocError.textContent =
            response.message || "No Surnoc options found.";
          setSessionState("error", response.message || "Property lookup failed.");
          appendLog(
            response.message || "Property lookup failed.",
            unavailable ? "warn" : "error"
          );
          return;
        }

        loadedSurnocs = Array.isArray(response.surnocOptions)
          ? response.surnocOptions
          : [];

        if (loadedSurnocs.length === 0) {
          setSelectPlaceholder(ui.surnocSelect, "No Surnoc options", true);
          setSessionState("error", "No Surnoc options returned.");
          appendLog("No Surnoc options returned for Survey No " + surveyNo + ".", "warn");
          return;
        }

        populateSelectOptions(ui.surnocSelect, "Select Surnoc", loadedSurnocs);
        setSessionState(
          "idle",
          "Loaded " +
            loadedSurnocs.length +
            " Surnoc options. Select Surnoc."
        );
        appendLog(
          "GO succeeded for Survey No " +
            surveyNo +
            "; loaded " +
            loadedSurnocs.length +
            " Surnoc options."
        );
      }
    );
  }

  function handleSurnocChange() {
    clearValidationErrors();
    clearDownstreamControls(DOWNSTREAM_AFTER_SURNOC);
    latestHissaRequestId += 1;

    const selectedDistrict = readSelectedOptionMeta(ui.districtSelect);
    const selectedTaluk = readSelectedOptionMeta(ui.talukSelect);
    const selectedHobli = readSelectedOptionMeta(ui.hobliSelect);
    const selectedVillage = readSelectedOptionMeta(ui.villageSelect);
    const selectedSurnoc = readSelectedOptionMeta(ui.surnocSelect);
    const surveyNo = ui.surveyNoInput.value.trim();

    if (!selectedSurnoc) {
      latestSurnocRequestId += 1;
      setSessionState("idle", "Select Surnoc to load Hissa options.");
      return;
    }

    if (
      !selectedDistrict ||
      !selectedTaluk ||
      !selectedHobli ||
      !selectedVillage ||
      !isVillageSynchronized ||
      !isSurveyNumberValid()
    ) {
      setSessionState(
        "error",
        "Complete location and Survey Number before selecting Surnoc."
      );
      return;
    }

    if (portalMode !== "mock") {
      setSessionState(
        "idle",
        "Live portal automation is disabled until permission is confirmed."
      );
      return;
    }

    latestSurnocRequestId += 1;
    const requestId = latestSurnocRequestId;
    const targetTabId = activeTabId;

    isOperationBusy = true;
    ui.districtSelect.disabled = true;
    ui.talukSelect.disabled = true;
    ui.hobliSelect.disabled = true;
    ui.villageSelect.disabled = true;
    ui.surveyNoInput.disabled = true;
    ui.surnocSelect.disabled = true;
    updateLoadOptionsButtonState();
    setSelectPlaceholder(ui.hissaSelect, "Loading hissa numbers...", true);
    setSessionState(
      "configuring",
      "Selecting Surnoc and waiting for Hissa options..."
    );

    chrome.runtime.sendMessage(
      {
        type: MSG.SELECT_SURNOC,
        tabId: targetTabId,
        payload: {
          requestId,
          district: selectedDistrict,
          taluk: selectedTaluk,
          hobli: selectedHobli,
          village: selectedVillage,
          surveyNo,
          surnoc: selectedSurnoc
        }
      },
      (response) => {
        if (requestId !== latestSurnocRequestId || targetTabId !== activeTabId) {
          return;
        }

        isOperationBusy = false;
        ui.districtSelect.disabled = false;
        ui.talukSelect.disabled = false;
        ui.hobliSelect.disabled = false;
        ui.villageSelect.disabled = false;
        ui.surveyNoInput.disabled = false;
        ui.surnocSelect.disabled = false;
        updateLoadOptionsButtonState();

        if (chrome.runtime.lastError || !response) {
          setSelectPlaceholder(ui.hissaSelect, "Hissa load failed", true);
          ui.hissaError.textContent = "Failed to communicate with mock page.";
          setSessionState("error", "Could not load Hissa options.");
          appendLog("Surnoc-to-Hissa update failed (no response).", "error");
          return;
        }

        if (!response.ok) {
          const unavailable = response.code === "HISSA_UNAVAILABLE";
          setSelectPlaceholder(
            ui.hissaSelect,
            unavailable ? "No Hissa records found" : "Hissa load failed",
            true
          );
          ui.hissaError.textContent =
            response.message || "Hissa update failed.";
          setSessionState("error", response.message || "Hissa update failed.");
          appendLog(
            response.message || "Hissa update failed.",
            unavailable ? "warn" : "error"
          );
          return;
        }

        loadedHissas = Array.isArray(response.hissaOptions)
          ? response.hissaOptions
          : [];

        if (loadedHissas.length === 0) {
          setSelectPlaceholder(ui.hissaSelect, "No Hissa options", true);
          setSessionState("error", "No Hissa options returned for Surnoc.");
          appendLog("No Hissa options returned for selected Surnoc.", "warn");
          return;
        }

        populateSelectOptions(ui.hissaSelect, "Select Hissa", loadedHissas);
        setSessionState(
          "idle",
          "Loaded " +
            loadedHissas.length +
            " Hissa options. Select Hissa."
        );
        appendLog(
          "Selected Surnoc '" +
            selectedSurnoc.text +
            "' and loaded " +
            loadedHissas.length +
            " Hissa options."
        );
      }
    );
  }

  function handleHissaChange() {
    clearValidationErrors();
    clearDownstreamControls(DOWNSTREAM_AFTER_HISSA);
    latestPeriodRequestId += 1;

    const selectedDistrict = readSelectedOptionMeta(ui.districtSelect);
    const selectedTaluk = readSelectedOptionMeta(ui.talukSelect);
    const selectedHobli = readSelectedOptionMeta(ui.hobliSelect);
    const selectedVillage = readSelectedOptionMeta(ui.villageSelect);
    const selectedSurnoc = readSelectedOptionMeta(ui.surnocSelect);
    const selectedHissa = readSelectedOptionMeta(ui.hissaSelect);
    const surveyNo = ui.surveyNoInput.value.trim();

    if (!selectedHissa) {
      latestHissaRequestId += 1;
      setSessionState("idle", "Select Hissa to load Period options.");
      return;
    }

    if (
      !selectedDistrict ||
      !selectedTaluk ||
      !selectedHobli ||
      !selectedVillage ||
      !isVillageSynchronized ||
      !isSurveyNumberValid() ||
      !selectedSurnoc
    ) {
      setSessionState(
        "error",
        "Complete location, Survey Number, and Surnoc before selecting Hissa."
      );
      return;
    }

    if (portalMode !== "mock") {
      setSessionState(
        "idle",
        "Live portal automation is disabled until permission is confirmed."
      );
      return;
    }

    latestHissaRequestId += 1;
    const requestId = latestHissaRequestId;
    const targetTabId = activeTabId;

    isOperationBusy = true;
    ui.districtSelect.disabled = true;
    ui.talukSelect.disabled = true;
    ui.hobliSelect.disabled = true;
    ui.villageSelect.disabled = true;
    ui.surveyNoInput.disabled = true;
    ui.surnocSelect.disabled = true;
    ui.hissaSelect.disabled = true;
    updateLoadOptionsButtonState();
    setSelectPlaceholder(ui.periodSelect, "Loading periods...", true);
    setSessionState(
      "configuring",
      "Selecting Hissa and waiting for Period options..."
    );

    chrome.runtime.sendMessage(
      {
        type: MSG.SELECT_HISSA,
        tabId: targetTabId,
        payload: {
          requestId,
          district: selectedDistrict,
          taluk: selectedTaluk,
          hobli: selectedHobli,
          village: selectedVillage,
          surveyNo,
          surnoc: selectedSurnoc,
          hissa: selectedHissa
        }
      },
      (response) => {
        if (requestId !== latestHissaRequestId || targetTabId !== activeTabId) {
          return;
        }

        isOperationBusy = false;
        ui.districtSelect.disabled = false;
        ui.talukSelect.disabled = false;
        ui.hobliSelect.disabled = false;
        ui.villageSelect.disabled = false;
        ui.surveyNoInput.disabled = false;
        ui.surnocSelect.disabled = false;
        ui.hissaSelect.disabled = false;
        updateLoadOptionsButtonState();

        if (chrome.runtime.lastError || !response) {
          setSelectPlaceholder(ui.periodSelect, "Period load failed", true);
          ui.periodError.textContent = "Failed to communicate with mock page.";
          setSessionState("error", "Could not load Period options.");
          appendLog("Hissa-to-Period update failed (no response).", "error");
          return;
        }

        if (!response.ok) {
          const unavailable = response.code === "PERIOD_UNAVAILABLE";
          setSelectPlaceholder(
            ui.periodSelect,
            unavailable ? "No Period records found" : "Period load failed",
            true
          );
          ui.periodError.textContent =
            response.message || "Period update failed.";
          setSessionState("error", response.message || "Period update failed.");
          appendLog(
            response.message || "Period update failed.",
            unavailable ? "warn" : "error"
          );
          return;
        }

        loadedPeriods = Array.isArray(response.periodOptions)
          ? response.periodOptions
          : [];

        if (loadedPeriods.length === 0) {
          setSelectPlaceholder(ui.periodSelect, "No Period options", true);
          setSessionState("error", "No Period options returned for Hissa.");
          appendLog("No Period options returned for selected Hissa.", "warn");
          return;
        }

        populateSelectOptions(ui.periodSelect, "Select Period", loadedPeriods);
        setSessionState(
          "idle",
          "Loaded " +
            loadedPeriods.length +
            " Period options. Select Period."
        );
        appendLog(
          "Selected Hissa '" +
            selectedHissa.text +
            "' and loaded " +
            loadedPeriods.length +
            " Period options."
        );
      }
    );
  }

  function handlePeriodChange() {
    clearValidationErrors();
    loadedYears = [];
    renderAvailableYears([]);
    updateStartSessionButtonState();

    const selectedDistrict = readSelectedOptionMeta(ui.districtSelect);
    const selectedTaluk = readSelectedOptionMeta(ui.talukSelect);
    const selectedHobli = readSelectedOptionMeta(ui.hobliSelect);
    const selectedVillage = readSelectedOptionMeta(ui.villageSelect);
    const selectedSurnoc = readSelectedOptionMeta(ui.surnocSelect);
    const selectedHissa = readSelectedOptionMeta(ui.hissaSelect);
    const selectedPeriod = readSelectedOptionMeta(ui.periodSelect);
    const surveyNo = ui.surveyNoInput.value.trim();

    if (!selectedPeriod) {
      latestPeriodRequestId += 1;
      setSessionState("idle", "Select Period to load available years.");
      return;
    }

    if (
      !selectedDistrict ||
      !selectedTaluk ||
      !selectedHobli ||
      !selectedVillage ||
      !isVillageSynchronized ||
      !isSurveyNumberValid() ||
      !selectedSurnoc ||
      !selectedHissa
    ) {
      setSessionState(
        "error",
        "Complete all upstream selections before selecting Period."
      );
      return;
    }

    if (portalMode !== "mock") {
      setSessionState(
        "idle",
        "Live portal automation is disabled until permission is confirmed."
      );
      return;
    }

    latestPeriodRequestId += 1;
    const requestId = latestPeriodRequestId;
    const targetTabId = activeTabId;

    isOperationBusy = true;
    ui.districtSelect.disabled = true;
    ui.talukSelect.disabled = true;
    ui.hobliSelect.disabled = true;
    ui.villageSelect.disabled = true;
    ui.surveyNoInput.disabled = true;
    ui.surnocSelect.disabled = true;
    ui.hissaSelect.disabled = true;
    ui.periodSelect.disabled = true;
    updateLoadOptionsButtonState();
    updateStartSessionButtonState();
    ui.availableYearsSummary.textContent = "Loading years...";
    setSessionState(
      "loading",
      "Selecting Period and reading available years..."
    );

    chrome.runtime.sendMessage(
      {
        type: MSG.SELECT_PERIOD,
        tabId: targetTabId,
        payload: {
          requestId,
          district: selectedDistrict,
          taluk: selectedTaluk,
          hobli: selectedHobli,
          village: selectedVillage,
          surveyNo,
          surnoc: selectedSurnoc,
          hissa: selectedHissa,
          period: selectedPeriod
        }
      },
      (response) => {
        if (requestId !== latestPeriodRequestId || targetTabId !== activeTabId) {
          return;
        }

        isOperationBusy = false;
        ui.districtSelect.disabled = false;
        ui.talukSelect.disabled = false;
        ui.hobliSelect.disabled = false;
        ui.villageSelect.disabled = false;
        ui.surveyNoInput.disabled = false;
        ui.surnocSelect.disabled = false;
        ui.hissaSelect.disabled = false;
        ui.periodSelect.disabled = false;
        updateLoadOptionsButtonState();

        if (chrome.runtime.lastError || !response) {
          loadedYears = [];
          renderAvailableYears([]);
          ui.periodError.textContent = "Failed to communicate with mock page.";
          updateStartSessionButtonState();
          setSessionState("error", "Could not load available years.");
          appendLog("Period-to-Year update failed (no response).", "error");
          return;
        }

        if (!response.ok) {
          loadedYears = [];
          renderAvailableYears([]);
          const unavailable = response.code === "YEAR_UNAVAILABLE";
          ui.availableYearsSummary.textContent = unavailable
            ? "No years found"
            : "Year load failed";
          ui.periodError.textContent =
            response.message || "Year update failed.";
          updateStartSessionButtonState();
          setSessionState("error", response.message || "Year update failed.");
          appendLog(
            response.message || "Year update failed.",
            unavailable ? "warn" : "error"
          );
          return;
        }

        loadedYears = Array.isArray(response.yearOptions)
          ? response.yearOptions
          : [];

        if (loadedYears.length === 0) {
          renderAvailableYears([]);
          updateStartSessionButtonState();
          setSessionState("error", "No available years returned for Period.");
          appendLog("No Year options returned for selected Period.", "warn");
          return;
        }

        renderAvailableYears(loadedYears);
        updateStartSessionButtonState();
        setSessionState(
          "idle",
          "Loaded " +
            loadedYears.length +
            " years (" +
            loadedYears[0].text +
            " to " +
            loadedYears[loadedYears.length - 1].text +
            "). Click Start Session (execution starts in Stage 5)."
        );
        appendLog(
          "Selected Period and discovered " +
            loadedYears.length +
            " chronological years (" +
            loadedYears[0].text +
            " to " +
            loadedYears[loadedYears.length - 1].text +
            ")."
        );
      }
    );
  }

  function applyLockedOptionToSelect(selectEl, optionMeta) {
    selectEl.textContent = "";
    const opt = document.createElement("option");
    opt.value = optionMeta.value;
    opt.textContent = optionMeta.text;
    opt.dataset.portalIndex = String(optionMeta.index);
    selectEl.appendChild(opt);
    selectEl.selectedIndex = 0;
  }

  function updateNavigationButtonsState() {
    const metrics = computeSessionMetrics(activeSession);
    const hasSession = Boolean(activeSession);
    const isCompleted = hasSession && activeSession.status === "completed";
    const isReviewable =
      hasSession &&
      (activeSession.status === "awaiting_review" ||
        activeSession.status === "no_records");

    ui.prevYearBtn.disabled = !(
      isReviewable &&
      !isOperationBusy &&
      activeSession.currentYearIndex > 0
    );

    ui.nextYearBtn.disabled = !(
      isReviewable &&
      !isOperationBusy &&
      activeSession.currentYearIndex < activeSession.totalYears - 1
    );

    ui.retryBtn.disabled = !(
      hasSession &&
      !isOperationBusy &&
      activeSession.status === "error"
    );

    ui.finishSessionBtn.disabled = !(
      isReviewable &&
      !isOperationBusy &&
      !isCompleted &&
      metrics.total > 0 &&
      metrics.processed === metrics.total &&
      metrics.unresolved === 0 &&
      metrics.failed === 0
    );

    ui.newPropertyBtn.disabled = isOperationBusy;
  }

  function applySessionToUi(session) {
    const cfg = session.propertyConfig;
    applyLockedOptionToSelect(ui.districtSelect, cfg.district);
    applyLockedOptionToSelect(ui.talukSelect, cfg.taluk);
    applyLockedOptionToSelect(ui.hobliSelect, cfg.hobli);
    applyLockedOptionToSelect(ui.villageSelect, cfg.village);
    ui.surveyNoInput.value = cfg.surveyNo;
    applyLockedOptionToSelect(ui.surnocSelect, cfg.surnoc);
    applyLockedOptionToSelect(ui.hissaSelect, cfg.hissa);
    applyLockedOptionToSelect(ui.periodSelect, cfg.period);

    loadedYears = session.availableYears.slice();
    isVillageSynchronized = true;
    setPropertyControlsLocked(true);

    const targetYear = session.availableYears[session.currentYearIndex];
    const fetchedKeys = Array.isArray(session.fetchedYearKeys)
      ? session.fetchedYearKeys
      : [];
    const noRecordKeys = Array.isArray(session.noRecordYearKeys)
      ? session.noRecordYearKeys
      : [];
    const failedKeys = Array.isArray(session.failedYearKeys)
      ? session.failedYearKeys
      : [];
    const metrics = computeSessionMetrics(session);

    renderAvailableYears(
      session.availableYears,
      session.status === "completed" ? -1 : session.currentYearIndex,
      fetchedKeys,
      noRecordKeys,
      failedKeys
    );
    renderYearProgress(
      targetYear ? targetYear.text : null,
      session.currentYearIndex + 1,
      session.totalYears,
      metrics
    );
    updateNavigationButtonsState();

    const isFinalYear = session.currentYearIndex >= session.totalYears - 1;
    const yearLabel = targetYear ? targetYear.text : "";

    if (session.status === "completed") {
      ui.completionSummary.hidden = false;
      ui.completionSummaryText.textContent =
        "Total: " +
        metrics.total +
        " | Records fetched: " +
        metrics.fetched +
        " | No records: " +
        metrics.noRecords +
        " | Unresolved: " +
        metrics.unresolved;
      setSessionState(
        "completed",
        "Session completed (" +
          metrics.processed +
          " of " +
          metrics.total +
          " years processed). Final records remain visible."
      );
      return;
    }

    ui.completionSummary.hidden = true;

    if (session.status === "awaiting_review") {
      setSessionState(
        "awaiting_review",
        isFinalYear && metrics.unresolved === 0
          ? "Final year (" +
              yearLabel +
              ") reviewed. Click Finish Session or Previous Year."
          : "Awaiting Human Review for " +
              yearLabel +
              ". Click Next Year or Previous Year."
      );
    } else if (session.status === "no_records") {
      setSessionState(
        "no_records",
        isFinalYear && metrics.unresolved === 0
          ? "No records for final year (" +
              yearLabel +
              "). Click Finish Session or Previous Year."
          : "No records available for " +
              yearLabel +
              ". Click Next Year or Previous Year."
      );
    } else if (session.status === "error") {
      setSessionState(
        "error",
        (session.errorMessage || "Fetch failed.") + " Click Retry to try again."
      );
    } else if (session.status === "fetching") {
      setSessionState(
        "fetching",
        "Fetching records for " + yearLabel + "..."
      );
    } else {
      setSessionState("ready", "Ready to Fetch " + yearLabel + ".");
    }
  }

  function restoreTabSessionIfValid(tabId) {
    const targetTabId = tabId;
    loadTabSession(targetTabId).then((savedSession) => {
      if (targetTabId !== activeTabId) {
        return;
      }
      if (!savedSession || savedSession.tabId !== targetTabId) {
        loadDistrictOptions(true);
        return;
      }

      if (savedSession.status === "fetching") {
        // Sidebar was closed while a fetch was in flight; mark interrupted if not completed.
        savedSession.status = "error";
        savedSession.errorMessage =
          "Previous fetch was interrupted; never repeating automatically.";
        void saveTabSession(savedSession);
      }

      const targetYear =
        savedSession.availableYears &&
        savedSession.availableYears[savedSession.currentYearIndex];

      chrome.runtime.sendMessage(
        {
          type: MSG.VALIDATE_SESSION_STATE,
          tabId: targetTabId,
          payload: {
            propertyConfig: savedSession.propertyConfig,
            availableYears: savedSession.availableYears,
            targetYear
          }
        },
        (res) => {
          if (targetTabId !== activeTabId) {
            return;
          }
          const yearMatches =
            savedSession.status === "error" || res.isYearSelectedOnPage;
          if (
            chrome.runtime.lastError ||
            !res ||
            !res.ok ||
            !yearMatches
          ) {
            void clearTabSession(targetTabId);
            activeSession = null;
            ui.surveyNoInput.value = "";
            renderYearProgress(null, 0, 0, null);
            appendLog(
              "Previous session invalidated because the page was refreshed or modified.",
              "warn"
            );
            loadDistrictOptions(
              false,
              "Page state changed; previous session cleared. Reconfigure property or click New Property."
            );
            return;
          }

          activeSession = savedSession;
          applySessionToUi(savedSession);
          appendLog(
            "Restored session (" +
              savedSession.sessionId +
              ") without repeating Fetch details."
          );
        }
      );
    });
  }

  function buildPropertyConfigSnapshot() {
    return Object.freeze({
      district: Object.freeze(readSelectedOptionMeta(ui.districtSelect)),
      taluk: Object.freeze(readSelectedOptionMeta(ui.talukSelect)),
      hobli: Object.freeze(readSelectedOptionMeta(ui.hobliSelect)),
      village: Object.freeze(readSelectedOptionMeta(ui.villageSelect)),
      surveyNo: ui.surveyNoInput.value.trim(),
      surnoc: Object.freeze(readSelectedOptionMeta(ui.surnocSelect)),
      hissa: Object.freeze(readSelectedOptionMeta(ui.hissaSelect)),
      period: Object.freeze(readSelectedOptionMeta(ui.periodSelect))
    });
  }

  function executeYearFetchForIndex(session, targetIndex) {
    const targetYear = session.availableYears[targetIndex];
    const targetTabId = session.tabId;
    latestFetchRequestId += 1;
    const operationId = latestFetchRequestId;

    isOperationBusy = true;
    setPropertyControlsLocked(true);
    updateNavigationButtonsState();
    setSessionState(
      "fetching",
      "Selecting " + targetYear.text + " and fetching records..."
    );

    chrome.runtime.sendMessage(
      {
        type: MSG.EXECUTE_YEAR_FETCH,
        tabId: targetTabId,
        payload: {
          requestId: operationId,
          sessionId: session.sessionId,
          sessionSnapshot: session,
          propertyConfig: session.propertyConfig,
          availableYears: session.availableYears,
          targetYearIndex: targetIndex,
          targetYear
        }
      },
      (response) => {
        if (operationId !== latestFetchRequestId || targetTabId !== activeTabId) {
          return;
        }

        isOperationBusy = false;

        if (chrome.runtime.lastError || !response) {
          session.status = "error";
          session.errorMessage = "Failed to communicate with background/page.";
          activeSession = session;
          void saveTabSession(session);
          applySessionToUi(session);
          appendLog("Fetch failed for " + targetYear.text + " (no response).", "error");
          return;
        }

        if (response.session) {
          activeSession = response.session;
          applySessionToUi(activeSession);
        }

        if (response.ok && response.outcome === "success") {
          appendLog(
            "Fetched " +
              targetYear.text +
              " (" +
              (targetIndex + 1) +
              " of " +
              session.totalYears +
              "). Awaiting human review."
          );
        } else if (response.ok && response.outcome === "no_records") {
          appendLog(
            "No records available for " + targetYear.text + ".",
            "warn"
          );
        } else {
          if (!response.session) {
            session.status = "error";
            session.errorMessage = response.message || "Fetch failed.";
            activeSession = session;
            void saveTabSession(session);
            applySessionToUi(session);
          }
          appendLog(
            "Fetch error for " +
              targetYear.text +
              ": " +
              (response.message || "Unknown error"),
            "error"
          );
        }
      }
    );
  }

  function handleStartSession(event) {
    event.preventDefault();
    clearValidationErrors();

    if (activeSession || isOperationBusy || ui.startSessionBtn.disabled) {
      return;
    }

    if (portalMode !== "mock") {
      setSessionState(
        "idle",
        "Live portal automation is disabled until permission is confirmed."
      );
      return;
    }

    const propertyConfig = buildPropertyConfigSnapshot();
    const availableYears = loadedYears.slice();

    if (
      !propertyConfig.district ||
      !propertyConfig.taluk ||
      !propertyConfig.hobli ||
      !propertyConfig.village ||
      !isVillageSynchronized ||
      !isSurveyNumberValid() ||
      !propertyConfig.surnoc ||
      !propertyConfig.hissa ||
      !propertyConfig.period ||
      availableYears.length === 0
    ) {
      setSessionState(
        "error",
        "Complete all property fields and load available years before starting."
      );
      appendLog("Cannot start session: incomplete property configuration.", "error");
      return;
    }

    const targetTabId = activeTabId;
    const oldestYear = availableYears[0];
    const sessionId =
      "sess_" +
      targetTabId +
      "_" +
      Date.now() +
      "_" +
      Math.random().toString(36).slice(2, 7);

    const newSession = {
      sessionId,
      tabId: targetTabId,
      propertyConfig,
      availableYears,
      currentYearIndex: 0,
      totalYears: availableYears.length,
      fetchedCount: 0,
      fetchedYearKeys: [],
      noRecordYearKeys: [],
      failedYearKeys: [],
      lastFetchedYear: null,
      currentTargetYear: oldestYear,
      currentOperationId: null,
      fetchStatus: "idle",
      status: "selecting_year",
      errorMessage: null,
      createdAt: Date.now()
    };

    activeSession = newSession;
    void saveTabSession(newSession);
    renderYearProgress(oldestYear.text, 1, newSession.totalYears, computeSessionMetrics(newSession));
    renderAvailableYears(availableYears, 0, [], [], []);
    appendLog("Session " + sessionId + " started; fetching oldest year " + oldestYear.text + ".");
    executeYearFetchForIndex(newSession, 0);
  }

  function handlePreviousYear() {
    if (!activeSession || isOperationBusy || ui.prevYearBtn.disabled) {
      return;
    }

    if (
      activeSession.status !== "awaiting_review" &&
      activeSession.status !== "no_records"
    ) {
      return;
    }

    const prevIndex = activeSession.currentYearIndex - 1;
    if (prevIndex < 0) {
      updateNavigationButtonsState();
      return;
    }

    const prevYear = activeSession.availableYears[prevIndex];
    appendLog("Previous Year clicked; navigating to " + prevYear.text + ".");
    executeYearFetchForIndex(activeSession, prevIndex);
  }

  function handleNextYear() {
    if (!activeSession || isOperationBusy || ui.nextYearBtn.disabled) {
      return;
    }

    if (
      activeSession.status !== "awaiting_review" &&
      activeSession.status !== "no_records"
    ) {
      return;
    }

    const nextIndex = activeSession.currentYearIndex + 1;
    if (nextIndex >= activeSession.totalYears) {
      updateNavigationButtonsState();
      return;
    }

    const nextYear = activeSession.availableYears[nextIndex];
    appendLog("Next Year clicked; advancing to " + nextYear.text + ".");
    executeYearFetchForIndex(activeSession, nextIndex);
  }

  function handleRetry() {
    if (!activeSession || isOperationBusy || ui.retryBtn.disabled) {
      return;
    }

    if (activeSession.status !== "error") {
      return;
    }

    const retryIndex = activeSession.currentYearIndex;
    const retryYear = activeSession.availableYears[retryIndex];
    appendLog("Retry clicked; re-attempting " + retryYear.text + ".");
    executeYearFetchForIndex(activeSession, retryIndex);
  }

  async function handleFinishSession() {
    if (!activeSession || isOperationBusy || ui.finishSessionBtn.disabled) {
      return;
    }

    const metrics = computeSessionMetrics(activeSession);
    if (metrics.unresolved > 0 || metrics.failed > 0 || metrics.processed !== metrics.total) {
      setSessionState(
        "error",
        "Cannot finish session while unresolved or failed years remain."
      );
      return;
    }

    activeSession = {
      ...activeSession,
      status: "completed",
      currentOperationId: null
    };
    await saveTabSession(activeSession);
    applySessionToUi(activeSession);
    appendLog(
      "Session completed (" +
        metrics.fetched +
        " fetched, " +
        metrics.noRecords +
        " no records, " +
        metrics.unresolved +
        " unresolved)."
    );
  }

  function renderConnectionStatus(payload) {
    if (!payload) {
      activeSession = null;
      isPortalConnected = false;
      isOldYearTabActive = false;
      portalMode = null;
      ui.connectionBadge.textContent = "Unknown";
      ui.connectionBadge.className = "badge badge-neutral";
      ui.connectionMessage.textContent = "Unable to read tab connection status.";
      setSelectPlaceholder(ui.districtSelect, "Open Bhoomi or mock fixture", true);
      clearDownstreamControls(DOWNSTREAM_AFTER_DISTRICT);
      setSessionState("disconnected", "Open Bhoomi Service2 or mock fixture.");
      return;
    }

    const tabChanged = payload.tabId !== activeTabId;
    const oldYearChanged = Boolean(payload.isOldYearActive) !== isOldYearTabActive;
    const pageReloaded = Boolean(
      !tabChanged &&
        payload.pageInstanceId &&
        lastPageInstanceId &&
        payload.pageInstanceId !== lastPageInstanceId
    );
    if (tabChanged) {
      activeSession = null;
      isOperationBusy = false;
      latestFetchRequestId += 1;
    }
    activeTabId = payload.tabId;
    lastPageInstanceId = payload.pageInstanceId || null;
    portalMode = payload.mode || null;
    isPortalConnected = payload.status === "connected";
    isOldYearTabActive = Boolean(payload.isOldYearActive);

    ui.connectionMessage.textContent = payload.message || "";

    if (payload.status === "connected") {
      if (portalMode === "mock") {
        ui.connectionBadge.textContent = "Mock Fixture";
      } else {
        ui.connectionBadge.textContent = isOldYearTabActive
          ? "Connected (Old Year)"
          : "Connected";
      }
      ui.connectionBadge.className = "badge badge-connected";

      if (isOldYearTabActive) {
        if (!isOperationBusy && (tabChanged || oldYearChanged || pageReloaded)) {
          if (pageReloaded && !activeSession) {
            appendLog("Webpage reloaded; property configuration reset.", "warn");
          }
          if (portalMode === "mock") {
            restoreTabSessionIfValid(activeTabId);
          } else {
            loadDistrictOptions(tabChanged);
          }
        } else if (!isOperationBusy && !activeSession && loadedDistricts.length === 0) {
          loadDistrictOptions(tabChanged);
        }
      } else {
        activeSession = null;
        loadedDistricts = [];
        setSelectPlaceholder(ui.districtSelect, "Select Old Year tab", true);
        clearDownstreamControls(DOWNSTREAM_AFTER_DISTRICT);
        setSessionState("idle", "Select the Old Year tab on the portal.");
      }
    } else if (payload.status === "script_not_ready") {
      activeSession = null;
      loadedDistricts = [];
      ui.connectionBadge.textContent = "Reload Tab";
      ui.connectionBadge.className = "badge badge-warn";
      setSelectPlaceholder(ui.districtSelect, "Reload tab", true);
      clearDownstreamControls(DOWNSTREAM_AFTER_DISTRICT);
      setSessionState("disconnected", "Reload the tab so the extension can connect.");
    } else {
      activeSession = null;
      loadedDistricts = [];
      ui.connectionBadge.textContent = "Not Connected";
      ui.connectionBadge.className = "badge badge-neutral";
      setSelectPlaceholder(ui.districtSelect, "Open Bhoomi or mock fixture", true);
      clearDownstreamControls(DOWNSTREAM_AFTER_DISTRICT);
      setSessionState(
        "disconnected",
        "Open Bhoomi Service2 or the local mock fixture."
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
    if (isOperationBusy) {
      appendLog("Cannot reset while an operation is in progress.", "warn");
      return;
    }

    if (activeSession && activeSession.status !== "completed") {
      const confirmed = window.confirm(
        "An active session is not finished yet. Discard it and configure a new property?"
      );
      if (!confirmed) {
        appendLog("New Property cancelled; active session kept.");
        return;
      }
    }

    latestDistrictRequestId += 1;
    latestTalukRequestId += 1;
    latestHobliRequestId += 1;
    latestVillageRequestId += 1;
    latestGoRequestId += 1;
    latestSurnocRequestId += 1;
    latestHissaRequestId += 1;
    latestPeriodRequestId += 1;
    latestFetchRequestId += 1;
    activeSession = null;
    isOperationBusy = false;
    isVillageSynchronized = false;
    ui.surveyNoInput.disabled = false;
    ui.surveyNoInput.value = "";
    clearValidationErrors();
    clearDownstreamControls(DOWNSTREAM_AFTER_DISTRICT);
    renderYearProgress(null, 0, 0, null);
    await clearTabSession(activeTabId);
    await clearTabDraft(activeTabId);

    if (portalMode === "mock" && isPortalConnected) {
      await new Promise((resolve) => {
        chrome.runtime.sendMessage(
          { type: MSG.RESET_MOCK_PORTAL, tabId: activeTabId },
          () => {
            void chrome.runtime.lastError;
            resolve();
          }
        );
      });
    }

    if (isPortalConnected && isOldYearTabActive) {
      loadDistrictOptions(false);
      setSessionState("idle", "Cleared. Select District to begin.");
    } else if (isPortalConnected) {
      setSessionState("idle", "Cleared. Select the Old Year tab on the portal.");
    } else {
      setSessionState("disconnected", "Cleared. Open Bhoomi or mock fixture.");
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
  ui.districtSelect.addEventListener("change", handleDistrictChange);
  ui.talukSelect.addEventListener("change", handleTalukChange);
  ui.hobliSelect.addEventListener("change", handleHobliChange);
  ui.villageSelect.addEventListener("change", handleVillageChange);
  ui.surveyNoInput.addEventListener("input", () => {
    validateSurveyNumberInput();
    latestGoRequestId += 1;
    latestSurnocRequestId += 1;
    latestHissaRequestId += 1;
    latestPeriodRequestId += 1;
    clearDownstreamControls(DOWNSTREAM_AFTER_VILLAGE);
    updateLoadOptionsButtonState();
    void saveTabDraft(readDraftValues());
  });
  ui.loadOptionsBtn.addEventListener("click", handleLoadPropertyOptions);
  ui.surnocSelect.addEventListener("change", handleSurnocChange);
  ui.hissaSelect.addEventListener("change", handleHissaChange);
  ui.periodSelect.addEventListener("change", handlePeriodChange);
  ui.propertyForm.addEventListener("submit", handleStartSession);
  ui.prevYearBtn.addEventListener("click", handlePreviousYear);
  ui.nextYearBtn.addEventListener("click", handleNextYear);
  ui.retryBtn.addEventListener("click", handleRetry);
  ui.finishSessionBtn.addEventListener("click", handleFinishSession);
  ui.newPropertyBtn.addEventListener("click", handleNewProperty);
  ui.clearLogBtn.addEventListener("click", () => {
    ui.activityLog.textContent = "";
  });

  document.addEventListener("DOMContentLoaded", () => {
    clearDownstreamControls(DOWNSTREAM_AFTER_DISTRICT);
    renderYearProgress(null, 0, 0, null);
    requestConnectionStatus();
  });
})();
