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
    SELECT_TALUK: "SELECT_TALUK"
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

    return false;
  });
})();
