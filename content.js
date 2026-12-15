/**
 * Read-only Stage 3.1 content script for Bhoomi Service2.
 * Reads connection state and Old Year District options without modifying the page.
 */
(function () {
  "use strict";

  const MSG = Object.freeze({
    PING: "PING",
    GET_DISTRICT_OPTIONS: "GET_DISTRICT_OPTIONS"
  });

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

  function readDistrictOptions() {
    const selectEl = document.querySelector(BHOOMI_CONFIG.OLD_YEAR.district);
    if (!selectEl || !isElementVisible(BHOOMI_CONFIG.OLD_YEAR.district)) {
      return {
        ok: false,
        code: "OLD_YEAR_INACTIVE",
        message: "Select the Old Year tab on Bhoomi to load District options."
      };
    }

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

    return {
      ok: true,
      options
    };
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
        hasOldYearTab,
        isOldYearActive
      });
      return false;
    }

    if (message.type === MSG.GET_DISTRICT_OPTIONS) {
      sendResponse(readDistrictOptions());
      return false;
    }

    return false;
  });
})();
