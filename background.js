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
  SELECT_SURNOC: "SELECT_SURNOC",
  SELECT_HISSA: "SELECT_HISSA",
  SELECT_PERIOD: "SELECT_PERIOD",
  VALIDATE_AND_SELECT_YEAR: "VALIDATE_AND_SELECT_YEAR",
  VALIDATE_SESSION_STATE: "VALIDATE_SESSION_STATE",
  FETCH_YEAR_DETAILS: "FETCH_YEAR_DETAILS",
  EXECUTE_YEAR_FETCH: "EXECUTE_YEAR_FETCH",
  RESET_MOCK_PORTAL: "RESET_MOCK_PORTAL"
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
    pageInstanceId: pingResult.pageInstanceId || null,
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

function getTabSessionKey(tabId) {
  return "tabSession_" + tabId;
}

function getTabDraftKey(tabId) {
  return "tabDraft_" + tabId;
}

async function cleanupClosedTabState(tabId) {
  if (typeof tabId !== "number" || !chrome.storage || !chrome.storage.session) {
    return;
  }
  try {
    await chrome.storage.session.remove([
      getTabSessionKey(tabId),
      getTabDraftKey(tabId)
    ]);
  } catch (error) {
    console.warn("[Human-in-Loop] Tab cleanup failed:", error);
  }
}

async function handleExecuteYearFetch(message) {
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
      message: "Active tab changed; ignoring stale fetch request."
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
        "Automated fetching on the live Bhoomi portal is disabled until portal permission is confirmed."
    };
  }

  const payload = message.payload || {};
  const sessionKey = getTabSessionKey(activeTab.id);

  if (chrome.storage && chrome.storage.session && payload.sessionSnapshot) {
    await chrome.storage.session.set({
      [sessionKey]: {
        ...payload.sessionSnapshot,
        status: "fetching",
        fetchStatus: "fetching",
        currentOperationId: payload.requestId || null,
        errorMessage: null
      }
    });
  }

  const response = await sendTabMessage(activeTab.id, {
    type: MSG.FETCH_YEAR_DETAILS,
    payload: {
      requestId: payload.requestId,
      propertyConfig: payload.propertyConfig,
      availableYears: payload.availableYears,
      targetYear: payload.targetYear,
      timeoutMs: payload.timeoutMs
    }
  });

  const finalResponse = response || {
    ok: false,
    code: "SCRIPT_NOT_READY",
    message: "Page script not ready or interrupted during fetch."
  };

  let updatedSession = null;
  if (chrome.storage && chrome.storage.session && payload.sessionId && payload.targetYear) {
    const stored = await chrome.storage.session.get(sessionKey);
    const current = stored[sessionKey];
    if (current && current.sessionId === payload.sessionId) {
      const yearKey =
        payload.targetYear.value + "|" + payload.targetYear.text;
      const fetchedKeys = Array.isArray(current.fetchedYearKeys)
        ? current.fetchedYearKeys.slice()
        : [];
      const noRecordKeys = Array.isArray(current.noRecordYearKeys)
        ? current.noRecordYearKeys.slice()
        : [];
      const failedKeys = Array.isArray(current.failedYearKeys)
        ? current.failedYearKeys.slice()
        : [];

      const removeKey = (arr, k) => arr.filter((item) => item !== k);

      if (finalResponse.ok && finalResponse.outcome === "success") {
        if (!fetchedKeys.includes(yearKey)) {
          fetchedKeys.push(yearKey);
        }
        updatedSession = {
          ...current,
          currentYearIndex: payload.targetYearIndex,
          currentTargetYear: payload.targetYear,
          lastFetchedYear: payload.targetYear,
          fetchedYearKeys: fetchedKeys,
          fetchedCount: fetchedKeys.length,
          noRecordYearKeys: removeKey(noRecordKeys, yearKey),
          failedYearKeys: removeKey(failedKeys, yearKey),
          currentOperationId: null,
          fetchStatus: "success",
          status: "awaiting_review",
          errorMessage: null
        };
      } else if (finalResponse.ok && finalResponse.outcome === "no_records") {
        if (!noRecordKeys.includes(yearKey)) {
          noRecordKeys.push(yearKey);
        }
        updatedSession = {
          ...current,
          currentYearIndex: payload.targetYearIndex,
          currentTargetYear: payload.targetYear,
          fetchedYearKeys: removeKey(fetchedKeys, yearKey),
          fetchedCount: removeKey(fetchedKeys, yearKey).length,
          noRecordYearKeys: noRecordKeys,
          failedYearKeys: removeKey(failedKeys, yearKey),
          currentOperationId: null,
          fetchStatus: "no_records",
          status: "no_records",
          errorMessage: null
        };
      } else {
        if (!failedKeys.includes(yearKey)) {
          failedKeys.push(yearKey);
        }
        updatedSession = {
          ...current,
          currentYearIndex: payload.targetYearIndex,
          currentTargetYear: payload.targetYear,
          fetchedYearKeys: fetchedKeys,
          fetchedCount: fetchedKeys.length,
          noRecordYearKeys: noRecordKeys,
          failedYearKeys: failedKeys,
          currentOperationId: null,
          fetchStatus: "error",
          status: "error",
          errorMessage: finalResponse.message || "Fetch failed."
        };
      }

      await chrome.storage.session.set({ [sessionKey]: updatedSession });
    }
  }

  return {
    ...finalResponse,
    tabId: activeTab.id,
    session: updatedSession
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

chrome.tabs.onRemoved.addListener((tabId) => {
  void cleanupClosedTabState(tabId);
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!sender || sender.id !== chrome.runtime.id) {
    return false;
  }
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
    message.type === MSG.SELECT_SURNOC ||
    message.type === MSG.SELECT_HISSA ||
    message.type === MSG.SELECT_PERIOD ||
    message.type === MSG.VALIDATE_AND_SELECT_YEAR ||
    message.type === MSG.VALIDATE_SESSION_STATE ||
    message.type === MSG.FETCH_YEAR_DETAILS ||
    message.type === MSG.RESET_MOCK_PORTAL
  ) {
    handleMockCascadeMessage(message)
      .then((result) => sendResponse(result))
      .catch((error) =>
        sendResponse({ ok: false, code: "INTERNAL_ERROR", message: error.message })
      );
    return true;
  }

  if (message.type === MSG.EXECUTE_YEAR_FETCH) {
    handleExecuteYearFetch(message)
      .then((result) => sendResponse(result))
      .catch((error) =>
        sendResponse({ ok: false, code: "INTERNAL_ERROR", message: error.message })
      );
    return true;
  }

  return false;
});
