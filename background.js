importScripts("selectors.js");

const MSG = Object.freeze({
  PING: "PING",
  GET_CONNECTION_STATUS: "GET_CONNECTION_STATUS",
  CONNECTION_STATUS_CHANGED: "CONNECTION_STATUS_CHANGED",
  GET_DISTRICT_OPTIONS: "GET_DISTRICT_OPTIONS"
});

/**
 * Configures the extension icon to open the side panel when clicked.
 */
function configureSidePanelBehavior() {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch((error) => {
        console.warn("[Human-in-Loop] Failed to set sidePanel behavior:", error);
      });
  }
}

chrome.runtime.onInstalled.addListener(() => {
  configureSidePanelBehavior();
});

configureSidePanelBehavior();

/**
 * Checks whether a URL belongs to the supported Bhoomi Service2 portal.
 */
function isSupportedPortalUrl(url) {
  return typeof url === "string" && url.startsWith(BHOOMI_CONFIG.PORTAL_URL_PREFIX);
}

/**
 * Sends a message to the content script on the specified tab.
 */
function sendTabMessage(tabId, message) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, message, (response) => {
      if (chrome.runtime.lastError || !response) {
        resolve(null);
        return;
      }
      resolve(response);
    });
  });
}

/**
 * Inspects the active tab in the current window and returns a read-only
 * connection status object.
 */
async function getActiveTabConnectionStatus() {
  const [activeTab] = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });

  if (!activeTab) {
    return {
      status: "no_tab",
      connected: false,
      tabId: null,
      isOldYearActive: false,
      message: "No active browser tab detected."
    };
  }

  if (!isSupportedPortalUrl(activeTab.url)) {
    await saveSessionStatus({ tabId: activeTab.id, connected: false });
    return {
      status: "unsupported_site",
      connected: false,
      tabId: activeTab.id,
      isOldYearActive: false,
      message: "Open Bhoomi Service2 to connect."
    };
  }

  const pingResult = await sendTabMessage(activeTab.id, { type: MSG.PING });
  if (!pingResult || !pingResult.ok) {
    await saveSessionStatus({ tabId: activeTab.id, connected: false });
    return {
      status: "script_not_ready",
      connected: false,
      tabId: activeTab.id,
      isOldYearActive: false,
      message: "Portal detected, but page script is not ready. Reload the tab."
    };
  }

  await saveSessionStatus({ tabId: activeTab.id, connected: true });
  return {
    status: "connected",
    connected: true,
    tabId: activeTab.id,
    isOldYearActive: Boolean(pingResult.isOldYearActive),
    message: pingResult.isOldYearActive
      ? "Connected to Bhoomi Service2 (Old Year active)."
      : "Connected to Bhoomi Service2 (Old Year tab not selected yet)."
  };
}

/**
 * Requests read-only District options from the active Bhoomi tab.
 */
async function handleGetDistrictOptions() {
  const [activeTab] = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });

  if (!activeTab || !isSupportedPortalUrl(activeTab.url)) {
    return {
      ok: false,
      code: "UNSUPPORTED_SITE",
      message: "Open Bhoomi Service2 to load District options."
    };
  }

  const response = await sendTabMessage(activeTab.id, {
    type: MSG.GET_DISTRICT_OPTIONS
  });

  if (!response) {
    return {
      ok: false,
      code: "SCRIPT_NOT_READY",
      message: "Page script not ready. Reload the Bhoomi tab."
    };
  }

  return response;
}

/**
 * Stores minimal read-only connection metadata in chrome.storage.session.
 * No property or landowner data is stored.
 */
async function saveSessionStatus(statusMeta) {
  if (!chrome.storage || !chrome.storage.session) {
    return;
  }
  try {
    await chrome.storage.session.set({
      connectionMeta: {
        tabId: statusMeta.tabId,
        connected: statusMeta.connected,
        updatedAt: Date.now()
      }
    });
  } catch (error) {
    console.warn("[Human-in-Loop] Session storage write failed:", error);
  }
}

/**
 * Broadcasts updated connection status to the side panel if open.
 */
async function broadcastConnectionStatus() {
  const payload = await getActiveTabConnectionStatus();
  chrome.runtime.sendMessage(
    { type: MSG.CONNECTION_STATUS_CHANGED, payload },
    () => {
      // Ignore error when side panel is not currently open.
      void chrome.runtime.lastError;
    }
  );
}

chrome.tabs.onActivated.addListener(() => {
  void broadcastConnectionStatus();
});

chrome.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
  if (!tab.active) {
    return;
  }
  if (changeInfo.status === "complete" || changeInfo.url) {
    void broadcastConnectionStatus();
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || !message.type) {
    return false;
  }

  if (message.type === MSG.GET_CONNECTION_STATUS) {
    getActiveTabConnectionStatus()
      .then((payload) => sendResponse({ ok: true, payload }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message.type === MSG.GET_DISTRICT_OPTIONS) {
    handleGetDistrictOptions()
      .then((result) => sendResponse(result))
      .catch((error) =>
        sendResponse({ ok: false, code: "INTERNAL_ERROR", message: error.message })
      );
    return true;
  }

  return false;
});
