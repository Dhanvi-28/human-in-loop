const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createMockDom({ hostname, pathname }) {
  let listener = null;
  let observerCallback = null;

  function makeSelect(id, options, disabled = false) {
    return {
      id,
      disabled,
      selectedIndex: 0,
      options: options.map((o) => ({
        value: o.value,
        textContent: o.text
      })),
      listeners: {},
      addEventListener(type, fn) {
        this.listeners[type] = this.listeners[type] || [];
        this.listeners[type].push(fn);
      },
      dispatchEvent(evt) {
        if (this.onChangeCallback && evt.type === "change") {
          this.onChangeCallback();
        }
      }
    };
  }

  const distEl = makeSelect("ctl00_MainContent_ddlODist", [
    { value: "0", text: "Select District" },
    { value: "2", text: "BAGALKOTE" },
    { value: "29", text: "BENGALURU SOUTH" },
    { value: "25", text: "KODAGU" },
    { value: "29", text: "RAMANAGARA" }
  ]);

  let talukEl = makeSelect(
    "ctl00_MainContent_ddlOTaluk",
    [{ value: "Select Taluk", text: "Select Taluk" }],
    true
  );

  const tab3El = { id: "ctl00_MainContent_Tab3" };

  const talukMap = {
    "BENGALURU SOUTH": [
      { value: "0", text: "Select Taluk" },
      { value: "1", text: "ANEKAL" },
      { value: "2", text: "BENGALURU SOUTH" }
    ],
    RAMANAGARA: [
      { value: "0", text: "Select Taluk" },
      { value: "1", text: "CHANNAPATNA" },
      { value: "4", text: "RAMANAGARA" },
      { value: "99", text: "RAMANAGARA" }
    ]
  };

  let simulateTimeout = false;

  distEl.onChangeCallback = () => {
    if (simulateTimeout) {
      return;
    }
    const chosen = distEl.options[distEl.selectedIndex];
    const nextOptions = talukMap[chosen ? chosen.textContent : ""] || [];
    setTimeout(() => {
      // Replace talukEl node reference to simulate UpdatePanel replacement.
      talukEl = makeSelect("ctl00_MainContent_ddlOTaluk", nextOptions, false);
      if (observerCallback) {
        observerCallback();
      }
    }, 20);
  };

  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    Event: class Event {
      constructor(type, opts) {
        this.type = type;
        this.bubbles = Boolean(opts && opts.bubbles);
      }
    },
    MutationObserver: class MutationObserver {
      constructor(cb) {
        observerCallback = cb;
      }
      observe() {}
      disconnect() {
        observerCallback = null;
      }
    },
    window: {
      location: {
        hostname,
        pathname,
        href: "http://" + hostname + pathname
      },
      getComputedStyle() {
        return { display: "block", visibility: "visible" };
      }
    },
    document: {
      body: {},
      querySelector(selector) {
        if (selector === "#ctl00_MainContent_ddlODist") return distEl;
        if (selector === "#ctl00_MainContent_ddlOTaluk") return talukEl;
        if (selector === "#ctl00_MainContent_Tab3") return tab3El;
        return null;
      }
    },
    chrome: {
      runtime: {
        onMessage: {
          addListener(fn) {
            listener = fn;
          }
        }
      }
    }
  };

  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, "..", "selectors.js"), "utf8"),
    sandbox
  );
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, "..", "content.js"), "utf8"),
    sandbox
  );

  function sendMessage(msg) {
    return new Promise((resolve) => {
      const isAsync = listener(msg, {}, resolve);
      if (!isAsync) {
        // synchronous sendResponse already called
      }
    });
  }

  return {
    sendMessage,
    setSimulateTimeout(flag) {
      simulateTimeout = flag;
    }
  };
}

async function runTests() {
  // 1. Live portal blocks SELECT_DISTRICT
  const liveMock = createMockDom({
    hostname: "landrecords.karnataka.gov.in",
    pathname: "/Service2/"
  });
  const liveRes = await liveMock.sendMessage({
    type: "SELECT_DISTRICT",
    payload: { requestId: 1, index: 3, text: "KODAGU", value: "25" }
  });
  assert.equal(liveRes.ok, false);
  assert.equal(liveRes.code, "LIVE_AUTOMATION_DISABLED");

  // 2. Mock fixture reads all Districts without deduplicating value "29"
  const mock = createMockDom({
    hostname: "127.0.0.1",
    pathname: "/tests/mock-bhoomi.html"
  });
  const distRes = await mock.sendMessage({ type: "GET_DISTRICT_OPTIONS" });
  assert.equal(distRes.ok, true);
  assert.equal(distRes.options.length, 4);
  assert.deepEqual(distRes.options[1], {
    index: 2,
    text: "BENGALURU SOUTH",
    value: "29"
  });
  assert.deepEqual(distRes.options[3], {
    index: 4,
    text: "RAMANAGARA",
    value: "29"
  });

  // 3. Selecting RAMANAGARA (index 4, value "29") loads RAMANAGARA taluks, preserving duplicate label
  const talukRes = await mock.sendMessage({
    type: "SELECT_DISTRICT",
    payload: { requestId: 2, index: 4, text: "RAMANAGARA", value: "29" }
  });
  assert.equal(talukRes.ok, true);
  assert.equal(talukRes.talukOptions.length, 3);
  assert.deepEqual(talukRes.talukOptions[1], {
    index: 2,
    text: "RAMANAGARA",
    value: "4"
  });
  assert.deepEqual(talukRes.talukOptions[2], {
    index: 3,
    text: "RAMANAGARA",
    value: "99"
  });

  // 4. Option mismatch (wrong label for index 2) is rejected
  const mismatchRes = await mock.sendMessage({
    type: "SELECT_DISTRICT",
    payload: { requestId: 3, index: 2, text: "RAMANAGARA", value: "29" }
  });
  assert.equal(mismatchRes.ok, false);
  assert.equal(mismatchRes.code, "OPTION_MISMATCH");

  // 5. Overlapping in-flight request is rejected
  const p1 = mock.sendMessage({
    type: "SELECT_DISTRICT",
    payload: { requestId: 4, index: 2, text: "BENGALURU SOUTH", value: "29" }
  });
  const p2 = mock.sendMessage({
    type: "SELECT_DISTRICT",
    payload: { requestId: 5, index: 4, text: "RAMANAGARA", value: "29" }
  });
  const [res1, res2] = await Promise.all([p1, p2]);
  assert.equal(res1.ok, true);
  assert.equal(res1.talukOptions[0].text, "ANEKAL");
  assert.equal(res2.ok, false);
  assert.equal(res2.code, "OPERATION_IN_FLIGHT");

  console.log("Stage 4.1 fixture tests: ALL PASSED (5/5)");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
