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
    SELECT_SURNOC: "SELECT_SURNOC"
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
  let isVillageSynchronized = false;
  let isOperationBusy = false;
  let latestDistrictRequestId = 0;
  let latestTalukRequestId = 0;
  let latestHobliRequestId = 0;
  let latestVillageRequestId = 0;
  let latestGoRequestId = 0;
  let latestSurnocRequestId = 0;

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

  function clearDownstreamControls(selectList = DOWNSTREAM_AFTER_DISTRICT) {
    if (selectList === DOWNSTREAM_AFTER_DISTRICT) {
      loadedTaluks = [];
      loadedHoblis = [];
      loadedVillages = [];
      isVillageSynchronized = false;
    } else if (selectList === DOWNSTREAM_AFTER_TALUK) {
      loadedHoblis = [];
      loadedVillages = [];
      isVillageSynchronized = false;
    } else if (selectList === DOWNSTREAM_AFTER_HOBLI) {
      loadedVillages = [];
      isVillageSynchronized = false;
      loadedSurnocs = [];
    } else if (selectList === DOWNSTREAM_AFTER_VILLAGE) {
      loadedSurnocs = [];
    }
    loadedHissas = [];

    for (const item of selectList) {
      const el = document.getElementById(item.id);
      if (el) {
        setSelectPlaceholder(el, item.placeholder, true);
      }
    }
    updateLoadOptionsButtonState();
    ui.startSessionBtn.disabled = true;
    ui.prevYearBtn.disabled = true;
    ui.nextYearBtn.disabled = true;
    ui.retryBtn.disabled = true;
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
      !isOperationBusy
    );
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
    ui.surveyNoInput.classList.remove("input-invalid");
    ui.surveyNoError.textContent = "";
    ui.formSummaryError.textContent = "";
    ui.formSummaryError.hidden = true;
  }

  function getTabStorageKey(tabId) {
    return "tabDraft_" + tabId;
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

  function loadDistrictOptions(shouldRestoreDraft = false) {
    setSelectPlaceholder(ui.districtSelect, "Loading districts...", true);
    clearDownstreamControls(DOWNSTREAM_AFTER_DISTRICT);
    clearValidationErrors();
    setSessionState("loading", "Reading District options...");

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

        const suffix =
          portalMode === "mock"
            ? "Select District to load Taluk options."
            : "Live automation disabled until portal permission is confirmed.";
        setSessionState(
          "idle",
          "Loaded " + loadedDistricts.length + " districts. " + suffix
        );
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
            " Hissa options. Period loading starts in Stage 4.6."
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

  function renderConnectionStatus(payload) {
    if (!payload) {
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
    activeTabId = payload.tabId;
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
        if (
          !isOperationBusy &&
          (tabChanged || oldYearChanged || loadedDistricts.length === 0)
        ) {
          loadDistrictOptions(tabChanged);
        }
      } else {
        loadedDistricts = [];
        setSelectPlaceholder(ui.districtSelect, "Select Old Year tab", true);
        clearDownstreamControls(DOWNSTREAM_AFTER_DISTRICT);
        setSessionState("idle", "Select the Old Year tab on the portal.");
      }
    } else if (payload.status === "script_not_ready") {
      loadedDistricts = [];
      ui.connectionBadge.textContent = "Reload Tab";
      ui.connectionBadge.className = "badge badge-warn";
      setSelectPlaceholder(ui.districtSelect, "Reload tab", true);
      clearDownstreamControls(DOWNSTREAM_AFTER_DISTRICT);
      setSessionState("disconnected", "Reload the tab so the extension can connect.");
    } else {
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
    latestDistrictRequestId += 1;
    latestTalukRequestId += 1;
    latestHobliRequestId += 1;
    latestVillageRequestId += 1;
    latestGoRequestId += 1;
    latestSurnocRequestId += 1;
    isOperationBusy = false;
    isVillageSynchronized = false;
    if (!ui.districtSelect.disabled) {
      ui.districtSelect.selectedIndex = 0;
    }
    ui.surveyNoInput.value = "";
    clearValidationErrors();
    clearDownstreamControls(DOWNSTREAM_AFTER_DISTRICT);
    renderYearProgress(null, 0, 0);
    await clearTabDraft(activeTabId);

    if (isPortalConnected && isOldYearTabActive) {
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
    clearDownstreamControls(DOWNSTREAM_AFTER_VILLAGE);
    updateLoadOptionsButtonState();
    void saveTabDraft(readDraftValues());
  });
  ui.loadOptionsBtn.addEventListener("click", handleLoadPropertyOptions);
  ui.surnocSelect.addEventListener("change", handleSurnocChange);
  ui.propertyForm.addEventListener("submit", (event) => {
    event.preventDefault();
  });
  ui.newPropertyBtn.addEventListener("click", handleNewProperty);
  ui.clearLogBtn.addEventListener("click", () => {
    ui.activityLog.textContent = "";
  });

  document.addEventListener("DOMContentLoaded", () => {
    clearDownstreamControls(DOWNSTREAM_AFTER_DISTRICT);
    renderYearProgress(null, 0, 0);
    requestConnectionStatus();
  });
})();
