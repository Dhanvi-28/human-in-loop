/**
 * Read-only Stage 2 content script for Bhoomi Service2.
 * Does not fill forms, click buttons, or extract landowner data.
 */
(function () {
  "use strict";

  const MSG = Object.freeze({
    PING: "PING"
  });

  function isElementVisible(selector) {
    const el = document.querySelector(selector);
    if (!el) {
      return false;
    }
    const style = window.getComputedStyle(el);
    return style.display !== "none" && style.visibility !== "hidden";
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || message.type !== MSG.PING) {
      return false;
    }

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
  });
})();
