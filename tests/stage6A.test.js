const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createBackgroundTestEnv() {
  const sessionStore = {};
  let activeTab = {
    id: 101,
    url: "http://127.0.0.1:8000/tests/mock-bhoomi.html",
    active: true
  };
  let messageListener = null;
  let tabRemovedListener = null;
  let tabMessageHandler = null;

  const sandbox = {
    console,
    Date,
    URL,
    Promise,
    importScripts(file) {
      vm.runInContext(
        fs.readFileSync(path.join(__dirname, "..", file), "utf8"),
        sandbox
      );
    },
    chrome: {
      runtime: {
        id: "ext-id-123",
        lastError: null,
        onInstalled: { addListener() {} },
        onMessage: {
          addListener(fn) {
            messageListener = fn;
          }
        },
        sendMessage(_msg, cb) {
          if (cb) cb();
        }
      },
      sidePanel: {
        setPanelBehavior: () => Promise.resolve()
      },
      storage: {
        session: {
          async set(obj) {
            Object.assign(sessionStore, obj);
          },
          async get(keys) {
            if (typeof keys === "string") {
              return { [keys]: sessionStore[keys] };
            }
            const out = {};
            for (const k of keys || []) {
              out[k] = sessionStore[k];
            }
            return out;
          },
          async remove(keys) {
            const list = Array.isArray(keys) ? keys : [keys];
            for (const k of list) {
              delete sessionStore[k];
            }
          }
        }
      },
      tabs: {
        async query() {
          return activeTab ? [activeTab] : [];
        },
        sendMessage(tabId, msg, cb) {
          if (!tabMessageHandler) {
            sandbox.chrome.runtime.lastError = { message: "No listener" };
            cb(undefined);
            sandbox.chrome.runtime.lastError = null;
            return;
          }
          tabMessageHandler(tabId, msg, cb);
        },
        onActivated: { addListener() {} },
        onUpdated: { addListener() {} },
        onRemoved: {
          addListener(fn) {
            tabRemovedListener = fn;
          }
        }
      }
    }
  };

  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, "..", "background.js"), "utf8"),
    sandbox
  );

  function invokeRuntimeMessage(msg, senderId = "ext-id-123") {
    return new Promise((resolve) => {
      const isAsync = messageListener(msg, { id: senderId }, resolve);
      if (!isAsync && senderId !== "ext-id-123") {
        resolve("REJECTED_SENDER");
      }
    });
  }

  return {
    sessionStore,
    invokeRuntimeMessage,
    setActiveTab(tab) {
      activeTab = tab;
    },
    setTabMessageHandler(fn) {
      tabMessageHandler = fn;
    },
    triggerTabRemoved(tabId) {
      if (tabRemovedListener) {
        tabRemovedListener(tabId);
      }
    }
  };
}

async function runTests() {
  const env = createBackgroundTestEnv();

  // 1. External sender is rejected
  const extRes = await env.invokeRuntimeMessage(
    { type: "GET_CONNECTION_STATUS" },
    "malicious-extension-id"
  );
  assert.equal(extRes, "REJECTED_SENDER");

  // 2. Connection status forwards pageInstanceId
  let currentPageId = "page_load_1";
  env.setTabMessageHandler((_tabId, msg, cb) => {
    if (msg.type === "PING") {
      cb({
        ok: true,
        mode: "mock",
        pageInstanceId: currentPageId,
        isOldYearActive: true
      });
    }
  });
  const conn1 = await env.invokeRuntimeMessage({ type: "GET_CONNECTION_STATUS" });
  assert.equal(conn1.ok, true);
  assert.equal(conn1.payload.pageInstanceId, "page_load_1");

  // Webpage reload changes pageInstanceId
  currentPageId = "page_load_2";
  const conn2 = await env.invokeRuntimeMessage({ type: "GET_CONNECTION_STATUS" });
  assert.equal(conn2.payload.pageInstanceId, "page_load_2");
  assert.notEqual(conn1.payload.pageInstanceId, conn2.payload.pageInstanceId);

  // 3. Interrupted fetch (content script invalidated) marks session error & does not increment fetchedCount
  env.setTabMessageHandler(null);
  const fetchRes = await env.invokeRuntimeMessage({
    type: "EXECUTE_YEAR_FETCH",
    tabId: 101,
    payload: {
      requestId: 1,
      sessionId: "sess_101",
      sessionSnapshot: {
        sessionId: "sess_101",
        tabId: 101,
        fetchedYearKeys: [],
        noRecordYearKeys: [],
        failedYearKeys: [],
        fetchedCount: 0,
        status: "selecting_year"
      },
      targetYearIndex: 0,
      targetYear: { index: 1, text: "2018-2019", value: "119" }
    }
  });
  assert.equal(fetchRes.ok, false);
  assert.equal(fetchRes.code, "SCRIPT_NOT_READY");
  assert.equal(fetchRes.session.status, "error");
  assert.equal(fetchRes.session.fetchedCount, 0);
  assert.deepEqual(fetchRes.session.failedYearKeys, ["119|2018-2019"]);

  // 4. Tab mismatch rejects stale tab requests
  const mismatch = await env.invokeRuntimeMessage({
    type: "EXECUTE_YEAR_FETCH",
    tabId: 999,
    payload: {}
  });
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.code, "TAB_MISMATCH");

  // 5. Tab closure cleans up only the closed tab's session and draft
  env.sessionStore["tabSession_101"] = { sessionId: "sess_101" };
  env.sessionStore["tabDraft_101"] = { surveyNo: "45" };
  env.sessionStore["tabSession_202"] = { sessionId: "sess_202" };
  env.sessionStore["tabDraft_202"] = { surveyNo: "232" };

  env.triggerTabRemoved(101);
  await new Promise((r) => setTimeout(r, 20));

  assert.equal(env.sessionStore["tabSession_101"], undefined);
  assert.equal(env.sessionStore["tabDraft_101"], undefined);
  assert.deepEqual(env.sessionStore["tabSession_202"], { sessionId: "sess_202" });
  assert.deepEqual(env.sessionStore["tabDraft_202"], { surveyNo: "232" });

  // 6. Live portal blocks EXECUTE_YEAR_FETCH in background.js
  env.setActiveTab({
    id: 303,
    url: "https://landrecords.karnataka.gov.in/Service2/",
    active: true
  });
  const liveBlocked = await env.invokeRuntimeMessage({
    type: "EXECUTE_YEAR_FETCH",
    tabId: 303,
    payload: {}
  });
  assert.equal(liveBlocked.ok, false);
  assert.equal(liveBlocked.code, "LIVE_AUTOMATION_DISABLED");

  console.log("Stage 6A recovery & cleanup tests: ALL PASSED (6/6)");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
