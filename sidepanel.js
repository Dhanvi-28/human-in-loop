(function () {
  "use strict";

  const MSG = Object.freeze({
    GET_CONNECTION_STATUS: "GET_CONNECTION_STATUS",
    CONNECTION_STATUS_CHANGED: "CONNECTION_STATUS_CHANGED"
  });

  const statusBadgeEl = document.getElementById("status-badge");
  const statusMessageEl = document.getElementById("status-message");
  const refreshBtnEl = document.getElementById("refresh-btn");

  /**
   * Updates the read-only connection status UI.
   */
  function renderConnectionStatus(payload) {
    if (!payload) {
      statusBadgeEl.textContent = "Unknown";
      statusBadgeEl.className = "badge badge-neutral";
      statusMessageEl.textContent = "Unable to read tab connection status.";
      return;
    }

    statusMessageEl.textContent = payload.message || "";

    if (payload.status === "connected") {
      statusBadgeEl.textContent = payload.isOldYearActive
        ? "Connected (Old Year)"
        : "Connected";
      statusBadgeEl.className = "badge badge-connected";
      return;
    }

    if (payload.status === "script_not_ready") {
      statusBadgeEl.textContent = "Reload Tab";
      statusBadgeEl.className = "badge badge-warn";
      return;
    }

    statusBadgeEl.textContent = "Not Connected";
    statusBadgeEl.className = "badge badge-neutral";
  }

  /**
   * Requests current active-tab connection status from the background worker.
   */
  function requestConnectionStatus() {
    refreshBtnEl.disabled = true;
    chrome.runtime.sendMessage(
      { type: MSG.GET_CONNECTION_STATUS },
      (response) => {
        refreshBtnEl.disabled = false;
        if (chrome.runtime.lastError || !response || !response.ok) {
          renderConnectionStatus(null);
          return;
        }
        renderConnectionStatus(response.payload);
      }
    );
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

  refreshBtnEl.addEventListener("click", requestConnectionStatus);
  document.addEventListener("DOMContentLoaded", requestConnectionStatus);
})();
