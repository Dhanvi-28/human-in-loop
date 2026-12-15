/**
 * Content script for Bhoomi Service2 (read-only) and local mock fixture (Stages 4.1–4.2).
 * Live portal automated selection remains disabled until portal permission is confirmed.
 */
(function () {
  "use strict";

  const MSG = Object.freeze({
    PING: "PING",
    GET_DISTRICT_OPTIONS: "GET_DISTRICT_OPTIONS",
    SELECT_DISTRICT: "SELECT_DISTRICT",
    SELECT_TALUK: "SELECT_TALUK",
    SELECT_HOBLI: "SELECT_HOBLI",
    SELECT_VILLAGE: "SELECT_VILLAGE",
    LOAD_PROPERTY_OPTIONS: "LOAD_PROPERTY_OPTIONS",
    SELECT_SURNOC: "SELECT_SURNOC"
  });

  const DEFAULT_WAIT_TIMEOUT_MS = 10000;
  let inFlightRequestId = null;

  function isLocalMockPage() {
    const host = window.location.hostname;
    const path = window.location.pathname || "";
    return (
      (host === "localhost" || host === "127.0.0.1") &&
      path.endsWith("/tests/mock-bhoomi.html")
    );
  }

  function isElementVisible(selector) {
    const el = document.querySelector(selector);
    if (!el) {
      return false;
    }
    const style = window.getComputedStyle(el);
    return style.display !== "none" && style.visibility !== "hidden";
  }

  function isPlaceholderOption(option, index) {
    if (index === 0) {
      const text = (option.textContent || "").trim();
      const value = (option.value || "").trim();
      if (value === "0" || /^Select\s/i.test(text) || /^Select\s/i.test(value)) {
        return true;
      }
    }
    return false;
  }

  function readOptionsFromSelect(selectEl) {
    const options = [];
    Array.from(selectEl.options).forEach((opt, index) => {
      if (isPlaceholderOption(opt, index)) {
        return;
      }
      options.push({
        index,
        text: (opt.textContent || "").trim(),
        value: opt.value
      });
    });
    return options;
  }

  function readDistrictOptions() {
    const selectEl = document.querySelector(BHOOMI_CONFIG.OLD_YEAR.district);
    if (!selectEl || !isElementVisible(BHOOMI_CONFIG.OLD_YEAR.district)) {
      return {
        ok: false,
        code: "OLD_YEAR_INACTIVE",
        message: "Select the Old Year tab on Bhoomi to load District options."
      };
    }

    return {
      ok: true,
      options: readOptionsFromSelect(selectEl)
    };
  }

  function validateSelectOption(selectEl, target, fieldLabel) {
    if (!target || typeof target.index !== "number") {
      return {
        ok: false,
        code: "INVALID_TARGET",
        message: "Missing " + fieldLabel + " selection index, label, or value."
      };
    }

    const opt = selectEl.options[target.index];
    if (!opt) {
      return {
        ok: false,
        code: "OPTION_NOT_FOUND",
        message:
          "Selected " + fieldLabel + " index is no longer present in the page DOM."
      };
    }

    const actualText = (opt.textContent || "").trim();
    const actualValue = opt.value;

    if (actualText !== target.text || actualValue !== target.value) {
      return {
        ok: false,
        code: "OPTION_MISMATCH",
        message:
          "Selected " +
          fieldLabel +
          " does not match current DOM option at index " +
          target.index +
          "."
      };
    }

    return { ok: true, option: opt };
  }

  function validateActiveSelection(selector, target, fieldLabel) {
    const el = document.querySelector(selector);
    if (!el || !isElementVisible(selector)) {
      return {
        ok: false,
        code: "CONTROL_NOT_VISIBLE",
        message: fieldLabel + " dropdown is not visible in the current DOM."
      };
    }

    const optionCheck = validateSelectOption(el, target, fieldLabel);
    if (!optionCheck.ok) {
      return optionCheck;
    }

    if (el.selectedIndex !== target.index) {
      return {
        ok: false,
        code: "PARENT_SELECTION_MISMATCH",
        message:
          fieldLabel +
          " selection on the page does not match the expected option."
      };
    }

    return { ok: true, element: el };
  }

  function serializeOptions(selectEl) {
    if (!selectEl) {
      return "";
    }
    return Array.from(selectEl.options)
      .map((o, i) => i + ":" + o.value + ":" + (o.textContent || "").trim())
      .join("|");
  }

  function waitForDependentUpdate(
    dependentSelector,
    dependentLabel,
    prevEl,
    prevSnapshot,
    timeoutMs
  ) {
    return new Promise((resolve, reject) => {
      let settled = false;
      let observer = null;
      let timer = null;

      function cleanup() {
        if (observer) {
          observer.disconnect();
          observer = null;
        }
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
      }

      function checkReady() {
        if (settled) {
          return;
        }
        const currentEl = document.querySelector(dependentSelector);
        if (!currentEl || currentEl.disabled) {
          return;
        }

        const nodeReplaced = currentEl !== prevEl;
        const currentSnapshot = serializeOptions(currentEl);
        const optionsChanged = currentSnapshot !== prevSnapshot;
        const options = readOptionsFromSelect(currentEl);

        if ((nodeReplaced || optionsChanged) && options.length > 0) {
          settled = true;
          cleanup();
          resolve(options);
        }
      }

      observer = new MutationObserver(checkReady);
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["disabled"]
      });

      timer = setTimeout(() => {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        reject(
          new Error("Timed out waiting for " + dependentLabel + " dropdown to update.")
        );
      }, timeoutMs);

      checkReady();
    });
  }

  async function selectCascadeStep({
    requestId,
    parentChecks,
    targetSelector,
    targetOption,
    targetLabel,
    dependentSelector,
    dependentLabel,
    timeoutCode
  }) {
    if (!isLocalMockPage()) {
      return {
        ok: false,
        code: "LIVE_AUTOMATION_DISABLED",
        message:
          "Automated selection on the live Bhoomi portal is disabled until portal permission is confirmed."
      };
    }

    if (inFlightRequestId !== null) {
      return {
        ok: false,
        code: "OPERATION_IN_FLIGHT",
        message: "Another selection operation is already in progress."
      };
    }

    const activeId = requestId || Date.now();
    inFlightRequestId = activeId;

    try {
      for (const parent of parentChecks) {
        const parentCheck = validateActiveSelection(
          parent.selector,
          parent.expected,
          parent.label
        );
        if (!parentCheck.ok) {
          return { ...parentCheck, requestId: activeId };
        }
      }

      const targetEl = document.querySelector(targetSelector);
      if (!targetEl || !isElementVisible(targetSelector) || targetEl.disabled) {
        return {
          ok: false,
          requestId: activeId,
          code: "TARGET_UNAVAILABLE",
          message: targetLabel + " dropdown is not ready in the current DOM."
        };
      }

      const preValidation = validateSelectOption(targetEl, targetOption, targetLabel);
      if (!preValidation.ok) {
        return { ...preValidation, requestId: activeId };
      }

      const prevDepEl = document.querySelector(dependentSelector);
      const prevDepSnapshot = serializeOptions(prevDepEl);

      // Select by exact index so duplicate values remain unambiguous.
      targetEl.selectedIndex = targetOption.index;
      targetEl.dispatchEvent(new Event("change", { bubbles: true }));

      const dependentOptions = await waitForDependentUpdate(
        dependentSelector,
        dependentLabel,
        prevDepEl,
        prevDepSnapshot,
        DEFAULT_WAIT_TIMEOUT_MS
      );

      for (const parent of parentChecks) {
        const postParentCheck = validateActiveSelection(
          parent.selector,
          parent.expected,
          parent.label
        );
        if (!postParentCheck.ok) {
          return {
            ok: false,
            requestId: activeId,
            code: "POST_UPDATE_VALIDATION_FAILED",
            message:
              parent.label + " selection changed unexpectedly after " + dependentLabel + " update."
          };
        }
      }

      const postTargetCheck = validateActiveSelection(
        targetSelector,
        targetOption,
        targetLabel
      );
      if (!postTargetCheck.ok) {
        return {
          ok: false,
          requestId: activeId,
          code: "POST_UPDATE_VALIDATION_FAILED",
          message:
            targetLabel + " selection could not be verified after " + dependentLabel + " update."
        };
      }

      return {
        ok: true,
        requestId: activeId,
        options: dependentOptions
      };
    } catch (error) {
      return {
        ok: false,
        requestId: activeId,
        code: timeoutCode,
        message: error.message || "Failed to load " + dependentLabel + " options."
      };
    } finally {
      if (inFlightRequestId === activeId) {
        inFlightRequestId = null;
      }
    }
  }

  async function handleSelectSurnoc(payload) {
    if (!isLocalMockPage()) {
      return {
        ok: false,
        code: "LIVE_AUTOMATION_DISABLED",
        message:
          "Automated selection on the live Bhoomi portal is disabled until portal permission is confirmed."
      };
    }

    if (inFlightRequestId !== null) {
      return {
        ok: false,
        code: "OPERATION_IN_FLIGHT",
        message: "Another selection operation is already in progress."
      };
    }

    const activeId = (payload && payload.requestId) || Date.now();
    inFlightRequestId = activeId;

    try {
      const surveyNo =
        payload && typeof payload.surveyNo === "string"
          ? payload.surveyNo.trim()
          : "";

      if (!/^\d+$/.test(surveyNo) || Number(surveyNo) <= 0) {
        return {
          ok: false,
          requestId: activeId,
          code: "INVALID_SURVEY_NUMBER",
          message: "Enter a valid positive numeric Survey Number."
        };
      }

      const locationChecks = [
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.district,
          expected: payload && payload.district,
          label: "District"
        },
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.taluk,
          expected: payload && payload.taluk,
          label: "Taluk"
        },
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.hobli,
          expected: payload && payload.hobli,
          label: "Hobli"
        },
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.village,
          expected: payload && payload.village,
          label: "Village"
        }
      ];

      for (const item of locationChecks) {
        const check = validateActiveSelection(
          item.selector,
          item.expected,
          item.label
        );
        if (!check.ok) {
          return { ...check, requestId: activeId };
        }
      }

      const surveyEl = document.querySelector(BHOOMI_CONFIG.OLD_YEAR.surveyNo);
      if (
        !surveyEl ||
        !isElementVisible(BHOOMI_CONFIG.OLD_YEAR.surveyNo) ||
        surveyEl.disabled ||
        String(surveyEl.value).trim() !== surveyNo
      ) {
        return {
          ok: false,
          requestId: activeId,
          code: "SURVEY_VALUE_MISMATCH",
          message: "Survey Number on the page does not match the expected value."
        };
      }

      const surnocEl = document.querySelector(BHOOMI_CONFIG.OLD_YEAR.surnoc);
      if (
        !surnocEl ||
        !isElementVisible(BHOOMI_CONFIG.OLD_YEAR.surnoc) ||
        surnocEl.disabled
      ) {
        return {
          ok: false,
          requestId: activeId,
          code: "TARGET_UNAVAILABLE",
          message: "Surnoc dropdown is not ready in the current DOM."
        };
      }

      const preValidation = validateSelectOption(
        surnocEl,
        payload && payload.surnoc,
        "Surnoc"
      );
      if (!preValidation.ok) {
        return { ...preValidation, requestId: activeId };
      }

      const prevHissaEl = document.querySelector(BHOOMI_CONFIG.OLD_YEAR.hissa);
      const prevHissaSnapshot = serializeOptions(prevHissaEl);

      surnocEl.selectedIndex = payload.surnoc.index;
      surnocEl.dispatchEvent(new Event("change", { bubbles: true }));

      const waitTimeout = (payload && payload.timeoutMs) || DEFAULT_WAIT_TIMEOUT_MS;
      const hissaResult = await waitForSelectOrUnavailable({
        selector: BHOOMI_CONFIG.OLD_YEAR.hissa,
        label: "Hissa",
        unavailableText: "No Hissa records found",
        prevEl: prevHissaEl,
        prevSnapshot: prevHissaSnapshot,
        timeoutMs: waitTimeout
      });

      if (!hissaResult.found) {
        return {
          ok: false,
          requestId: activeId,
          code: "HISSA_UNAVAILABLE",
          message:
            hissaResult.message ||
            "No Hissa records found for the selected Surnoc."
        };
      }

      for (const item of locationChecks) {
        const postCheck = validateActiveSelection(
          item.selector,
          item.expected,
          item.label
        );
        if (!postCheck.ok) {
          return {
            ok: false,
            requestId: activeId,
            code: "POST_UPDATE_VALIDATION_FAILED",
            message: item.label + " selection changed unexpectedly after Hissa update."
          };
        }
      }

      const refreshedSurvey = document.querySelector(BHOOMI_CONFIG.OLD_YEAR.surveyNo);
      if (!refreshedSurvey || String(refreshedSurvey.value).trim() !== surveyNo) {
        return {
          ok: false,
          requestId: activeId,
          code: "POST_UPDATE_VALIDATION_FAILED",
          message: "Survey Number changed unexpectedly after Hissa update."
        };
      }

      const postSurnoc = validateActiveSelection(
        BHOOMI_CONFIG.OLD_YEAR.surnoc,
        payload && payload.surnoc,
        "Surnoc"
      );
      if (!postSurnoc.ok) {
        return {
          ok: false,
          requestId: activeId,
          code: "POST_UPDATE_VALIDATION_FAILED",
          message: "Surnoc selection could not be verified after Hissa update."
        };
      }

      return {
        ok: true,
        requestId: activeId,
        hissaOptions: hissaResult.options
      };
    } catch (error) {
      return {
        ok: false,
        requestId: activeId,
        code: "HISSA_LOAD_TIMEOUT",
        message: error.message || "Timed out waiting for Hissa dropdown to update."
      };
    } finally {
      if (inFlightRequestId === activeId) {
        inFlightRequestId = null;
      }
    }
  }

  async function handleSelectDistrict(payload) {
    const result = await selectCascadeStep({
      requestId: payload && payload.requestId,
      parentChecks: [],
      targetSelector: BHOOMI_CONFIG.OLD_YEAR.district,
      targetOption: payload,
      targetLabel: "District",
      dependentSelector: BHOOMI_CONFIG.OLD_YEAR.taluk,
      dependentLabel: "Taluk",
      timeoutCode: "TALUK_LOAD_TIMEOUT"
    });
    if (result.ok) {
      return { ...result, talukOptions: result.options };
    }
    return result;
  }

  async function handleSelectTaluk(payload) {
    const result = await selectCascadeStep({
      requestId: payload && payload.requestId,
      parentChecks: [
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.district,
          expected: payload && payload.district,
          label: "District"
        }
      ],
      targetSelector: BHOOMI_CONFIG.OLD_YEAR.taluk,
      targetOption: payload && payload.taluk,
      targetLabel: "Taluk",
      dependentSelector: BHOOMI_CONFIG.OLD_YEAR.hobli,
      dependentLabel: "Hobli",
      timeoutCode: "HOBLI_LOAD_TIMEOUT"
    });
    if (result.ok) {
      return { ...result, hobliOptions: result.options };
    }
    return result;
  }

  async function handleSelectHobli(payload) {
    const result = await selectCascadeStep({
      requestId: payload && payload.requestId,
      parentChecks: [
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.district,
          expected: payload && payload.district,
          label: "District"
        },
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.taluk,
          expected: payload && payload.taluk,
          label: "Taluk"
        }
      ],
      targetSelector: BHOOMI_CONFIG.OLD_YEAR.hobli,
      targetOption: payload && payload.hobli,
      targetLabel: "Hobli",
      dependentSelector: BHOOMI_CONFIG.OLD_YEAR.village,
      dependentLabel: "Village",
      timeoutCode: "VILLAGE_LOAD_TIMEOUT"
    });
    if (result.ok) {
      return { ...result, villageOptions: result.options };
    }
    return result;
  }

  function waitForElementEnabled(selector, label, timeoutMs) {
    return new Promise((resolve, reject) => {
      let settled = false;
      let observer = null;
      let timer = null;

      function cleanup() {
        if (observer) {
          observer.disconnect();
          observer = null;
        }
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
      }

      function checkReady() {
        if (settled) {
          return;
        }
        const el = document.querySelector(selector);
        if (el && !el.disabled && isElementVisible(selector)) {
          settled = true;
          cleanup();
          resolve(el);
        }
      }

      observer = new MutationObserver(checkReady);
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["disabled"]
      });

      timer = setTimeout(() => {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        reject(new Error("Timed out waiting for " + label + " to become enabled."));
      }, timeoutMs);

      checkReady();
    });
  }

  async function handleSelectVillage(payload) {
    if (!isLocalMockPage()) {
      return {
        ok: false,
        code: "LIVE_AUTOMATION_DISABLED",
        message:
          "Automated selection on the live Bhoomi portal is disabled until portal permission is confirmed."
      };
    }

    if (inFlightRequestId !== null) {
      return {
        ok: false,
        code: "OPERATION_IN_FLIGHT",
        message: "Another selection operation is already in progress."
      };
    }

    const activeId = (payload && payload.requestId) || Date.now();
    inFlightRequestId = activeId;

    try {
      const parentChecks = [
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.district,
          expected: payload && payload.district,
          label: "District"
        },
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.taluk,
          expected: payload && payload.taluk,
          label: "Taluk"
        },
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.hobli,
          expected: payload && payload.hobli,
          label: "Hobli"
        }
      ];

      for (const parent of parentChecks) {
        const check = validateActiveSelection(
          parent.selector,
          parent.expected,
          parent.label
        );
        if (!check.ok) {
          return { ...check, requestId: activeId };
        }
      }

      const villageEl = document.querySelector(BHOOMI_CONFIG.OLD_YEAR.village);
      if (
        !villageEl ||
        !isElementVisible(BHOOMI_CONFIG.OLD_YEAR.village) ||
        villageEl.disabled
      ) {
        return {
          ok: false,
          requestId: activeId,
          code: "TARGET_UNAVAILABLE",
          message: "Village dropdown is not ready in the current DOM."
        };
      }

      const preValidation = validateSelectOption(
        villageEl,
        payload && payload.village,
        "Village"
      );
      if (!preValidation.ok) {
        return { ...preValidation, requestId: activeId };
      }

      villageEl.selectedIndex = payload.village.index;
      villageEl.dispatchEvent(new Event("change", { bubbles: true }));

      await waitForElementEnabled(
        BHOOMI_CONFIG.OLD_YEAR.surveyNo,
        "Survey Number",
        (payload && payload.timeoutMs) || DEFAULT_WAIT_TIMEOUT_MS
      );

      for (const parent of parentChecks) {
        const postCheck = validateActiveSelection(
          parent.selector,
          parent.expected,
          parent.label
        );
        if (!postCheck.ok) {
          return {
            ok: false,
            requestId: activeId,
            code: "POST_UPDATE_VALIDATION_FAILED",
            message: parent.label + " selection changed unexpectedly after Village update."
          };
        }
      }

      const postVillage = validateActiveSelection(
        BHOOMI_CONFIG.OLD_YEAR.village,
        payload && payload.village,
        "Village"
      );
      if (!postVillage.ok) {
        return {
          ok: false,
          requestId: activeId,
          code: "POST_UPDATE_VALIDATION_FAILED",
          message: "Village selection could not be verified after update."
        };
      }

      return {
        ok: true,
        requestId: activeId
      };
    } catch (error) {
      return {
        ok: false,
        requestId: activeId,
        code: "VILLAGE_SYNC_TIMEOUT",
        message: error.message || "Failed to synchronize Village selection."
      };
    } finally {
      if (inFlightRequestId === activeId) {
        inFlightRequestId = null;
      }
    }
  }

  async function handleSelectSurnoc(payload) {
    if (!isLocalMockPage()) {
      return {
        ok: false,
        code: "LIVE_AUTOMATION_DISABLED",
        message:
          "Automated selection on the live Bhoomi portal is disabled until portal permission is confirmed."
      };
    }

    if (inFlightRequestId !== null) {
      return {
        ok: false,
        code: "OPERATION_IN_FLIGHT",
        message: "Another selection operation is already in progress."
      };
    }

    const activeId = (payload && payload.requestId) || Date.now();
    inFlightRequestId = activeId;

    try {
      const surveyNo =
        payload && typeof payload.surveyNo === "string"
          ? payload.surveyNo.trim()
          : "";

      if (!/^\d+$/.test(surveyNo) || Number(surveyNo) <= 0) {
        return {
          ok: false,
          requestId: activeId,
          code: "INVALID_SURVEY_NUMBER",
          message: "Enter a valid positive numeric Survey Number."
        };
      }

      const locationChecks = [
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.district,
          expected: payload && payload.district,
          label: "District"
        },
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.taluk,
          expected: payload && payload.taluk,
          label: "Taluk"
        },
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.hobli,
          expected: payload && payload.hobli,
          label: "Hobli"
        },
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.village,
          expected: payload && payload.village,
          label: "Village"
        }
      ];

      for (const item of locationChecks) {
        const check = validateActiveSelection(
          item.selector,
          item.expected,
          item.label
        );
        if (!check.ok) {
          return { ...check, requestId: activeId };
        }
      }

      const surveyEl = document.querySelector(BHOOMI_CONFIG.OLD_YEAR.surveyNo);
      if (
        !surveyEl ||
        !isElementVisible(BHOOMI_CONFIG.OLD_YEAR.surveyNo) ||
        surveyEl.disabled ||
        String(surveyEl.value).trim() !== surveyNo
      ) {
        return {
          ok: false,
          requestId: activeId,
          code: "SURVEY_VALUE_MISMATCH",
          message: "Survey Number on the page does not match the expected value."
        };
      }

      const surnocEl = document.querySelector(BHOOMI_CONFIG.OLD_YEAR.surnoc);
      if (
        !surnocEl ||
        !isElementVisible(BHOOMI_CONFIG.OLD_YEAR.surnoc) ||
        surnocEl.disabled
      ) {
        return {
          ok: false,
          requestId: activeId,
          code: "TARGET_UNAVAILABLE",
          message: "Surnoc dropdown is not ready in the current DOM."
        };
      }

      const preValidation = validateSelectOption(
        surnocEl,
        payload && payload.surnoc,
        "Surnoc"
      );
      if (!preValidation.ok) {
        return { ...preValidation, requestId: activeId };
      }

      const prevHissaEl = document.querySelector(BHOOMI_CONFIG.OLD_YEAR.hissa);
      const prevHissaSnapshot = serializeOptions(prevHissaEl);

      surnocEl.selectedIndex = payload.surnoc.index;
      surnocEl.dispatchEvent(new Event("change", { bubbles: true }));

      const waitTimeout = (payload && payload.timeoutMs) || DEFAULT_WAIT_TIMEOUT_MS;
      const hissaResult = await waitForSelectOrUnavailable({
        selector: BHOOMI_CONFIG.OLD_YEAR.hissa,
        label: "Hissa",
        unavailableText: "No Hissa records found",
        prevEl: prevHissaEl,
        prevSnapshot: prevHissaSnapshot,
        timeoutMs: waitTimeout
      });

      if (!hissaResult.found) {
        return {
          ok: false,
          requestId: activeId,
          code: "HISSA_UNAVAILABLE",
          message:
            hissaResult.message ||
            "No Hissa records found for the selected Surnoc."
        };
      }

      for (const item of locationChecks) {
        const postCheck = validateActiveSelection(
          item.selector,
          item.expected,
          item.label
        );
        if (!postCheck.ok) {
          return {
            ok: false,
            requestId: activeId,
            code: "POST_UPDATE_VALIDATION_FAILED",
            message: item.label + " selection changed unexpectedly after Hissa update."
          };
        }
      }

      const refreshedSurvey = document.querySelector(BHOOMI_CONFIG.OLD_YEAR.surveyNo);
      if (!refreshedSurvey || String(refreshedSurvey.value).trim() !== surveyNo) {
        return {
          ok: false,
          requestId: activeId,
          code: "POST_UPDATE_VALIDATION_FAILED",
          message: "Survey Number changed unexpectedly after Hissa update."
        };
      }

      const postSurnoc = validateActiveSelection(
        BHOOMI_CONFIG.OLD_YEAR.surnoc,
        payload && payload.surnoc,
        "Surnoc"
      );
      if (!postSurnoc.ok) {
        return {
          ok: false,
          requestId: activeId,
          code: "POST_UPDATE_VALIDATION_FAILED",
          message: "Surnoc selection could not be verified after Hissa update."
        };
      }

      return {
        ok: true,
        requestId: activeId,
        hissaOptions: hissaResult.options
      };
    } catch (error) {
      return {
        ok: false,
        requestId: activeId,
        code: "HISSA_LOAD_TIMEOUT",
        message: error.message || "Timed out waiting for Hissa dropdown to update."
      };
    } finally {
      if (inFlightRequestId === activeId) {
        inFlightRequestId = null;
      }
    }
  }

  function waitForSurveyPostbackSettle(surveyNo, timeoutMs) {
    return new Promise((resolve) => {
      let settled = false;
      let observer = null;
      let timer = null;
      let idleTimer = null;

      function finish() {
        if (settled) {
          return;
        }
        settled = true;
        if (observer) {
          observer.disconnect();
          observer = null;
        }
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
        if (idleTimer) {
          clearTimeout(idleTimer);
          idleTimer = null;
        }
        resolve();
      }

      function checkStatus() {
        const statusEl = document.querySelector("#mock-status");
        const statusText = statusEl ? (statusEl.textContent || "").trim() : "";

        if (statusText.includes("ready for Go")) {
          finish();
          return;
        }

        // If no validating state started after the macrotask, settle cleanly.
        if (!statusText.includes("Validating Survey Number")) {
          if (idleTimer) {
            clearTimeout(idleTimer);
          }
          idleTimer = setTimeout(finish, 30);
        }
      }

      observer = new MutationObserver(checkStatus);
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true
      });

      timer = setTimeout(finish, Math.min(timeoutMs, 1000));

      // Yield past any inline onchange setTimeout(..., 0) before checking.
      setTimeout(checkStatus, 20);
    });
  }

  function waitForSelectOrUnavailable({
    selector,
    label,
    unavailableText,
    prevEl,
    prevSnapshot,
    timeoutMs
  }) {
    const initialStatusEl = document.querySelector("#mock-status");
    const initialStatusText = initialStatusEl
      ? (initialStatusEl.textContent || "").trim()
      : "";
    let statusMutated = false;

    return new Promise((resolve, reject) => {
      let settled = false;
      let observer = null;
      let timer = null;

      function cleanup() {
        if (observer) {
          observer.disconnect();
          observer = null;
        }
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
      }

      function checkState() {
        if (settled) {
          return;
        }

        const currentEl = document.querySelector(selector);
        if (currentEl && !currentEl.disabled) {
          const nodeReplaced = currentEl !== prevEl;
          const optionsChanged = serializeOptions(currentEl) !== prevSnapshot;
          const options = readOptionsFromSelect(currentEl);
          if ((nodeReplaced || optionsChanged) && options.length > 0) {
            settled = true;
            cleanup();
            resolve({ found: true, options });
            return;
          }
        }

        const statusEl = document.querySelector("#mock-status");
        const statusText = statusEl ? (statusEl.textContent || "").trim() : "";
        if (statusText !== initialStatusText) {
          statusMutated = true;
        }
        if (
          statusMutated &&
          unavailableText &&
          statusText.includes(unavailableText)
        ) {
          settled = true;
          cleanup();
          resolve({ found: false, message: statusText });
        }
      }

      observer = new MutationObserver(checkState);
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["disabled"]
      });

      timer = setTimeout(() => {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        reject(new Error("Timed out waiting for " + label + " dropdown to update."));
      }, timeoutMs);

      checkState();
    });
  }

  async function handleLoadPropertyOptions(payload) {
    if (!isLocalMockPage()) {
      return {
        ok: false,
        code: "LIVE_AUTOMATION_DISABLED",
        message:
          "Automated selection on the live Bhoomi portal is disabled until portal permission is confirmed."
      };
    }

    if (inFlightRequestId !== null) {
      return {
        ok: false,
        code: "OPERATION_IN_FLIGHT",
        message: "Another property operation is already in progress."
      };
    }

    const activeId = (payload && payload.requestId) || Date.now();
    inFlightRequestId = activeId;

    try {
      const surveyNo =
        payload && typeof payload.surveyNo === "string"
          ? payload.surveyNo.trim()
          : "";

      if (!/^\d+$/.test(surveyNo) || Number(surveyNo) <= 0) {
        return {
          ok: false,
          requestId: activeId,
          code: "INVALID_SURVEY_NUMBER",
          message: "Enter a valid positive numeric Survey Number."
        };
      }

      const locationChecks = [
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.district,
          expected: payload && payload.district,
          label: "District"
        },
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.taluk,
          expected: payload && payload.taluk,
          label: "Taluk"
        },
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.hobli,
          expected: payload && payload.hobli,
          label: "Hobli"
        },
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.village,
          expected: payload && payload.village,
          label: "Village"
        }
      ];

      for (const checkItem of locationChecks) {
        const check = validateActiveSelection(
          checkItem.selector,
          checkItem.expected,
          checkItem.label
        );
        if (!check.ok) {
          return { ...check, requestId: activeId };
        }
      }

      const surveyEl = document.querySelector(BHOOMI_CONFIG.OLD_YEAR.surveyNo);
      if (
        !surveyEl ||
        !isElementVisible(BHOOMI_CONFIG.OLD_YEAR.surveyNo) ||
        surveyEl.disabled
      ) {
        return {
          ok: false,
          requestId: activeId,
          code: "SURVEY_INPUT_UNAVAILABLE",
          message: "Survey Number input is not enabled on the page."
        };
      }

      surveyEl.value = surveyNo;
      surveyEl.dispatchEvent(new Event("input", { bubbles: true }));
      surveyEl.dispatchEvent(new Event("change", { bubbles: true }));

      const waitTimeout = (payload && payload.timeoutMs) || DEFAULT_WAIT_TIMEOUT_MS;
      await waitForSurveyPostbackSettle(surveyNo, waitTimeout);

      // Re-query and revalidate all selections immediately before clicking GO.
      for (const checkItem of locationChecks) {
        const recheck = validateActiveSelection(
          checkItem.selector,
          checkItem.expected,
          checkItem.label
        );
        if (!recheck.ok) {
          return { ...recheck, requestId: activeId };
        }
      }

      const refreshedSurveyEl = document.querySelector(
        BHOOMI_CONFIG.OLD_YEAR.surveyNo
      );
      if (
        !refreshedSurveyEl ||
        refreshedSurveyEl.disabled ||
        String(refreshedSurveyEl.value).trim() !== surveyNo
      ) {
        return {
          ok: false,
          requestId: activeId,
          code: "SURVEY_VALUE_MISMATCH",
          message: "Survey Number value could not be verified before clicking Go."
        };
      }

      const goBtn = document.querySelector(BHOOMI_CONFIG.OLD_YEAR.goButton);
      if (!goBtn || !isElementVisible(BHOOMI_CONFIG.OLD_YEAR.goButton) || goBtn.disabled) {
        return {
          ok: false,
          requestId: activeId,
          code: "GO_BUTTON_UNAVAILABLE",
          message: "GO button is not available on the page."
        };
      }

      const prevSurnocEl = document.querySelector(BHOOMI_CONFIG.OLD_YEAR.surnoc);
      const prevSurnocSnapshot = serializeOptions(prevSurnocEl);

      goBtn.click();

      const goResult = await waitForSelectOrUnavailable({
        selector: BHOOMI_CONFIG.OLD_YEAR.surnoc,
        label: "Surnoc",
        unavailableText: "No Surnoc records found",
        prevEl: prevSurnocEl,
        prevSnapshot: prevSurnocSnapshot,
        timeoutMs: waitTimeout
      });

      if (!goResult.found) {
        return {
          ok: false,
          requestId: activeId,
          code: "PROPERTY_UNAVAILABLE",
          message:
            goResult.message ||
            "No Surnoc records found for Survey Number " + surveyNo + "."
        };
      }

      const surnocOptions = goResult.options;

      for (const checkItem of locationChecks) {
        const postCheck = validateActiveSelection(
          checkItem.selector,
          checkItem.expected,
          checkItem.label
        );
        if (!postCheck.ok) {
          return {
            ok: false,
            requestId: activeId,
            code: "POST_UPDATE_VALIDATION_FAILED",
            message:
              checkItem.label + " selection changed unexpectedly after clicking Go."
          };
        }
      }

      return {
        ok: true,
        requestId: activeId,
        surnocOptions
      };
    } catch (error) {
      return {
        ok: false,
        requestId: activeId,
        code: "SURNOC_LOAD_TIMEOUT",
        message:
          error.message ||
          "Timed out waiting for Surnoc dropdown to update."
      };
    } finally {
      if (inFlightRequestId === activeId) {
        inFlightRequestId = null;
      }
    }
  }

  async function handleSelectSurnoc(payload) {
    if (!isLocalMockPage()) {
      return {
        ok: false,
        code: "LIVE_AUTOMATION_DISABLED",
        message:
          "Automated selection on the live Bhoomi portal is disabled until portal permission is confirmed."
      };
    }

    if (inFlightRequestId !== null) {
      return {
        ok: false,
        code: "OPERATION_IN_FLIGHT",
        message: "Another selection operation is already in progress."
      };
    }

    const activeId = (payload && payload.requestId) || Date.now();
    inFlightRequestId = activeId;

    try {
      const surveyNo =
        payload && typeof payload.surveyNo === "string"
          ? payload.surveyNo.trim()
          : "";

      if (!/^\d+$/.test(surveyNo) || Number(surveyNo) <= 0) {
        return {
          ok: false,
          requestId: activeId,
          code: "INVALID_SURVEY_NUMBER",
          message: "Enter a valid positive numeric Survey Number."
        };
      }

      const locationChecks = [
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.district,
          expected: payload && payload.district,
          label: "District"
        },
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.taluk,
          expected: payload && payload.taluk,
          label: "Taluk"
        },
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.hobli,
          expected: payload && payload.hobli,
          label: "Hobli"
        },
        {
          selector: BHOOMI_CONFIG.OLD_YEAR.village,
          expected: payload && payload.village,
          label: "Village"
        }
      ];

      for (const item of locationChecks) {
        const check = validateActiveSelection(
          item.selector,
          item.expected,
          item.label
        );
        if (!check.ok) {
          return { ...check, requestId: activeId };
        }
      }

      const surveyEl = document.querySelector(BHOOMI_CONFIG.OLD_YEAR.surveyNo);
      if (
        !surveyEl ||
        !isElementVisible(BHOOMI_CONFIG.OLD_YEAR.surveyNo) ||
        surveyEl.disabled ||
        String(surveyEl.value).trim() !== surveyNo
      ) {
        return {
          ok: false,
          requestId: activeId,
          code: "SURVEY_VALUE_MISMATCH",
          message: "Survey Number on the page does not match the expected value."
        };
      }

      const surnocEl = document.querySelector(BHOOMI_CONFIG.OLD_YEAR.surnoc);
      if (
        !surnocEl ||
        !isElementVisible(BHOOMI_CONFIG.OLD_YEAR.surnoc) ||
        surnocEl.disabled
      ) {
        return {
          ok: false,
          requestId: activeId,
          code: "TARGET_UNAVAILABLE",
          message: "Surnoc dropdown is not ready in the current DOM."
        };
      }

      const preValidation = validateSelectOption(
        surnocEl,
        payload && payload.surnoc,
        "Surnoc"
      );
      if (!preValidation.ok) {
        return { ...preValidation, requestId: activeId };
      }

      const prevHissaEl = document.querySelector(BHOOMI_CONFIG.OLD_YEAR.hissa);
      const prevHissaSnapshot = serializeOptions(prevHissaEl);

      surnocEl.selectedIndex = payload.surnoc.index;
      surnocEl.dispatchEvent(new Event("change", { bubbles: true }));

      const waitTimeout = (payload && payload.timeoutMs) || DEFAULT_WAIT_TIMEOUT_MS;
      const hissaResult = await waitForSelectOrUnavailable({
        selector: BHOOMI_CONFIG.OLD_YEAR.hissa,
        label: "Hissa",
        unavailableText: "No Hissa records found",
        prevEl: prevHissaEl,
        prevSnapshot: prevHissaSnapshot,
        timeoutMs: waitTimeout
      });

      if (!hissaResult.found) {
        return {
          ok: false,
          requestId: activeId,
          code: "HISSA_UNAVAILABLE",
          message:
            hissaResult.message ||
            "No Hissa records found for the selected Surnoc."
        };
      }

      for (const item of locationChecks) {
        const postCheck = validateActiveSelection(
          item.selector,
          item.expected,
          item.label
        );
        if (!postCheck.ok) {
          return {
            ok: false,
            requestId: activeId,
            code: "POST_UPDATE_VALIDATION_FAILED",
            message: item.label + " selection changed unexpectedly after Hissa update."
          };
        }
      }

      const refreshedSurvey = document.querySelector(BHOOMI_CONFIG.OLD_YEAR.surveyNo);
      if (!refreshedSurvey || String(refreshedSurvey.value).trim() !== surveyNo) {
        return {
          ok: false,
          requestId: activeId,
          code: "POST_UPDATE_VALIDATION_FAILED",
          message: "Survey Number changed unexpectedly after Hissa update."
        };
      }

      const postSurnoc = validateActiveSelection(
        BHOOMI_CONFIG.OLD_YEAR.surnoc,
        payload && payload.surnoc,
        "Surnoc"
      );
      if (!postSurnoc.ok) {
        return {
          ok: false,
          requestId: activeId,
          code: "POST_UPDATE_VALIDATION_FAILED",
          message: "Surnoc selection could not be verified after Hissa update."
        };
      }

      return {
        ok: true,
        requestId: activeId,
        hissaOptions: hissaResult.options
      };
    } catch (error) {
      return {
        ok: false,
        requestId: activeId,
        code: "HISSA_LOAD_TIMEOUT",
        message: error.message || "Timed out waiting for Hissa dropdown to update."
      };
    } finally {
      if (inFlightRequestId === activeId) {
        inFlightRequestId = null;
      }
    }
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || !message.type) {
      return false;
    }

    if (message.type === MSG.PING) {
      const hasOldYearTab = Boolean(
        document.querySelector(BHOOMI_CONFIG.TABS.oldYear)
      );
      const isOldYearActive = isElementVisible(BHOOMI_CONFIG.OLD_YEAR.district);

      sendResponse({
        ok: true,
        url: window.location.href,
        mode: isLocalMockPage() ? "mock" : "live",
        hasOldYearTab,
        isOldYearActive
      });
      return false;
    }

    if (message.type === MSG.GET_DISTRICT_OPTIONS) {
      sendResponse(readDistrictOptions());
      return false;
    }

    if (message.type === MSG.SELECT_DISTRICT) {
      handleSelectDistrict(message.payload)
        .then((result) => sendResponse(result))
        .catch((error) =>
          sendResponse({
            ok: false,
            code: "INTERNAL_ERROR",
            message: error.message
          })
        );
      return true;
    }

    if (message.type === MSG.SELECT_TALUK) {
      handleSelectTaluk(message.payload)
        .then((result) => sendResponse(result))
        .catch((error) =>
          sendResponse({
            ok: false,
            code: "INTERNAL_ERROR",
            message: error.message
          })
        );
      return true;
    }

    if (message.type === MSG.SELECT_HOBLI) {
      handleSelectHobli(message.payload)
        .then((result) => sendResponse(result))
        .catch((error) =>
          sendResponse({
            ok: false,
            code: "INTERNAL_ERROR",
            message: error.message
          })
        );
      return true;
    }

    if (message.type === MSG.SELECT_VILLAGE) {
      handleSelectVillage(message.payload)
        .then((result) => sendResponse(result))
        .catch((error) =>
          sendResponse({
            ok: false,
            code: "INTERNAL_ERROR",
            message: error.message
          })
        );
      return true;
    }

    if (message.type === MSG.LOAD_PROPERTY_OPTIONS) {
      handleLoadPropertyOptions(message.payload)
        .then((result) => sendResponse(result))
        .catch((error) =>
          sendResponse({
            ok: false,
            code: "INTERNAL_ERROR",
            message: error.message
          })
        );
      return true;
    }

    if (message.type === MSG.SELECT_SURNOC) {
      handleSelectSurnoc(message.payload)
        .then((result) => sendResponse(result))
        .catch((error) =>
          sendResponse({
            ok: false,
            code: "INTERNAL_ERROR",
            message: error.message
          })
        );
      return true;
    }

    return false;
  });
})();
