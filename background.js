importScripts("selectors.js");

const MSG = Object.freeze({
  PING: "PING",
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

function isLivePortalUrl(url) {
  return typeof url === "string" && url.startsWith(BHOOMI_CONFIG.PORTAL_URL_PREFIX);
}

function isMockPortalUrl(url) {
  if (typeof url !== "string") {
    return false;
  }
  try {
    const parsed = new URL(url);
    return (
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") &&
      parsed.pathname.endsWith("/tests/mock-bhoomi.html")
    );
  } catch {
    return false;
  }
}

function getPortalMode(url) {
  if (isLivePortalUrl(url)) {
    return "live";
  }
  if (isMockPortalUrl(url)) {
    return "mock";
  }
  return null;
}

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

async function getActiveTabConnectionStatus() {
  const [activeTab] = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });

  if (!activeTab) {
    return {
      status: "no_tab",
      connected: false,
      mode: null,
      tabId: null,
      isOldYearActive: false,
      message: "No active browser tab detected."
    };
  }

  const mode = getPortalMode(activeTab.url);
  if (!mode) {
    await saveSessionStatus({ tabId: activeTab.id, connected: false, mode: null });
    return {
      status: "unsupported_site",
      connected: false,
      mode: null,
      tabId: activeTab.id,
      isOldYearActive: false,
      message: "Open Bhoomi Service2 or the local mock fixture to connect."
    };
  }

  const pingResult = await sendTabMessage(activeTab.id, { type: MSG.PING });
  if (!pingResult || !pingResult.ok) {
    await saveSessionStatus({ tabId: activeTab.id, connected: false, mode });
    return {
      status: "script_not_ready",
      connected: false,
      mode,
      tabId: activeTab.id,
      isOldYearActive: false,
      message: "Page detected, but content script is not ready. Reload the tab."
    };
  }

  await saveSessionStatus({ tabId: activeTab.id, connected: true, mode });
  const label = mode === "mock" ? "Local Mock Fixture" : "Bhoomi Service2";
  return {
    status: "connected",
    connected: true,
    mode,
    tabId: activeTab.id,
    isOldYearActive: Boolean(pingResult.isOldYearActive),
    message: pingResult.isOldYearActive
      ? "Connected to " + label + " (Old Year active)."
      : "Connected to " + label + " (Old Year tab not selected yet)."
  };
}

async function handleGetDistrictOptions() {
  const [activeTab] = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });

  if (!activeTab || !getPortalMode(activeTab.url)) {
    return {
      ok: false,
      code: "UNSUPPORTED_SITE",
      message: "Open Bhoomi Service2 or the local mock fixture to load Districts."
    };
  }

  const response = await sendTabMessage(activeTab.id, {
    type: MSG.GET_DISTRICT_OPTIONS
  });

  if (!response) {
    return {
      ok: false,
      code: "SCRIPT_NOT_READY",
      message: "Page script not ready. Reload the tab."
    };
  }

  return response;
}

async function handleMockCascadeMessage(message) {
  const [activeTab] = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });

  if (!activeTab) {
    return {
      ok: false,
      code: "NO_ACTIVE_TAB",
      message: "No active browser tab found."
    };
  }

  if (typeof message.tabId === "number" && message.tabId !== activeTab.id) {
    return {
      ok: false,
      code: "TAB_MISMATCH",
      message: "Active tab changed; ignoring stale selection."
    };
  }

  const mode = getPortalMode(activeTab.url);
  if (!mode) {
    return {
      ok: false,
      code: "UNSUPPORTED_SITE",
      message: "Active tab is not a supported portal or mock fixture."
    };
  }

  if (mode === "live") {
    return {
      ok: false,
      code: "LIVE_AUTOMATION_DISABLED",
      message:
        "Automated selection on the live Bhoomi portal is disabled until portal permission is confirmed."
    };
  }

  const response = await sendTabMessage(activeTab.id, {
    type: message.type,
    payload: message.payload
  });

  if (!response) {
    return {
      ok: false,
      code: "SCRIPT_NOT_READY",
      message: "Page script not ready. Reload the tab."
    };
  }

  return {
    ...response,
    tabId: activeTab.id
  };
}

async function saveSessionStatus(statusMeta) {
  if (!chrome.storage || !chrome.storage.session) {
    return;
  }
  try {
    await chrome.storage.session.set({
      connectionMeta: {
        tabId: statusMeta.tabId,
        connected: statusMeta.connected,
        mode: statusMeta.mode,
        updatedAt: Date.now()
      }
    });
  } catch (error) {
    console.warn("[Human-in-Loop] Session storage write failed:", error);
  }
}

async function broadcastConnectionStatus() {
  const payload = await getActiveTabConnectionStatus();
  chrome.runtime.sendMessage(
    { type: MSG.CONNECTION_STATUS_CHANGED, payload },
    () => {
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

  if (
    message.type === MSG.SELECT_DISTRICT ||
    message.type === MSG.SELECT_TALUK ||
    message.type === MSG.SELECT_HOBLI ||
    message.type === MSG.SELECT_VILLAGE ||
    message.type === MSG.LOAD_PROPERTY_OPTIONS ||
    message.type === MSG.SELECT_SURNOC
  ) {
    handleMockCascadeMessage(message)
      .then((result) => sendResponse(result))
      .catch((error) =>
        sendResponse({ ok: false, code: "INTERNAL_ERROR", message: error.message })
      );
    return true;
  }

  return false;
});
