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
      dispatchEvent(evt) {
        if (this.onChangeCallback && evt.type === "change") {
          this.onChangeCallback();
        }
      }
    };
  }

  const distEl = makeSelect("ctl00_MainContent_ddlODist", [
    { value: "0", text: "Select District" },
    { value: "25", text: "KODAGU" },
    { value: "29", text: "RAMANAGARA" }
  ]);

  let talukEl = makeSelect(
    "ctl00_MainContent_ddlOTaluk",
    [{ value: "Select Taluk", text: "Select Taluk" }],
    true
  );

  let hobliEl = makeSelect(
    "ctl00_MainContent_ddlOHobli",
    [{ value: "Select Hobli", text: "Select Hobli" }],
    true
  );

  const tab3El = { id: "ctl00_MainContent_Tab3" };

  const talukMap = {
    KODAGU: [
      { value: "0", text: "Select Taluk" },
      { value: "4", text: "PONNAMPETE" },
      { value: "1", text: "MADIKERI" }
    ],
    RAMANAGARA: [
      { value: "0", text: "Select Taluk" },
      { value: "4", text: "RAMANAGARA" },
      { value: "99", text: "RAMANAGARA" }
    ]
  };

  const hobliMap = {
    "KODAGU|4|PONNAMPETE": [
      { value: "0", text: "Select Hobli" },
      { value: "6", text: "BALELE" },
      { value: "2", text: "HUDIKERI" },
      { value: "5", text: "PONNAMPETE" },
      { value: "4", text: "SHREEMANGALA" }
    ],
    "RAMANAGARA|99|RAMANAGARA": [
      { value: "0", text: "Select Hobli" },
      { value: "20", text: "BIDADI" },
      { value: "21", text: "BIDADI" }
    ]
  };

  function wireTalukChange() {
    talukEl.onChangeCallback = () => {
      const d = distEl.options[distEl.selectedIndex];
      const t = talukEl.options[talukEl.selectedIndex];
      const key =
        d && t ? d.textContent + "|" + t.value + "|" + t.textContent : "";
      const nextHoblis = hobliMap[key] || [];
      setTimeout(() => {
        hobliEl = makeSelect(
          "ctl00_MainContent_ddlOHobli",
          nextHoblis,
          nextHoblis.length === 0
        );
        if (observerCallback) {
          observerCallback();
        }
      }, 20);
    };
  }

  distEl.onChangeCallback = () => {
    const chosen = distEl.options[distEl.selectedIndex];
    const nextTaluks = talukMap[chosen ? chosen.textContent : ""] || [];
    setTimeout(() => {
      talukEl = makeSelect("ctl00_MainContent_ddlOTaluk", nextTaluks, false);
      wireTalukChange();
      hobliEl = makeSelect(
        "ctl00_MainContent_ddlOHobli",
        [{ value: "Select Hobli", text: "Select Hobli" }],
        true
      );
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
        if (selector === "#ctl00_MainContent_ddlOHobli") return hobliEl;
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
      listener(msg, {}, resolve);
    });
  }

  return { sendMessage };
}

async function runTests() {
  // 1. Live portal blocks SELECT_TALUK
  const liveMock = createMockDom({
    hostname: "landrecords.karnataka.gov.in",
    pathname: "/Service2/"
  });
  const liveRes = await liveMock.sendMessage({
    type: "SELECT_TALUK",
    payload: {
      requestId: 1,
      district: { index: 1, text: "KODAGU", value: "25" },
      taluk: { index: 1, text: "PONNAMPETE", value: "4" }
    }
  });
  assert.equal(liveRes.ok, false);
  assert.equal(liveRes.code, "LIVE_AUTOMATION_DISABLED");

  const mock = createMockDom({
    hostname: "127.0.0.1",
    pathname: "/tests/mock-bhoomi.html"
  });

  // 2. Select KODAGU -> PONNAMPETE -> Hoblis
  const d1 = await mock.sendMessage({
    type: "SELECT_DISTRICT",
    payload: { requestId: 10, index: 1, text: "KODAGU", value: "25" }
  });
  assert.equal(d1.ok, true);

  const h1 = await mock.sendMessage({
    type: "SELECT_TALUK",
    payload: {
      requestId: 11,
      district: { index: 1, text: "KODAGU", value: "25" },
      taluk: { index: 1, text: "PONNAMPETE", value: "4" }
    }
  });
  assert.equal(h1.ok, true);
  assert.equal(h1.hobliOptions.length, 4);
  assert.deepEqual(h1.hobliOptions[0], { index: 1, text: "BALELE", value: "6" });

  // 3. Parent mismatch (claiming RAMANAGARA while KODAGU is selected) is rejected
  const mismatchRes = await mock.sendMessage({
    type: "SELECT_TALUK",
    payload: {
      requestId: 12,
      district: { index: 2, text: "RAMANAGARA", value: "29" },
      taluk: { index: 1, text: "PONNAMPETE", value: "4" }
    }
  });
  assert.equal(mismatchRes.ok, false);
  assert.equal(mismatchRes.code, "PARENT_SELECTION_MISMATCH");

  // 4. Parent change resets Hobli and duplicate Taluk/Hobli labels are preserved
  const d2 = await mock.sendMessage({
    type: "SELECT_DISTRICT",
    payload: { requestId: 13, index: 2, text: "RAMANAGARA", value: "29" }
  });
  assert.equal(d2.ok, true);

  const h2 = await mock.sendMessage({
    type: "SELECT_TALUK",
    payload: {
      requestId: 14,
      district: { index: 2, text: "RAMANAGARA", value: "29" },
      taluk: { index: 2, text: "RAMANAGARA", value: "99" }
    }
  });
  assert.equal(h2.ok, true);
  assert.equal(h2.hobliOptions.length, 2);
  assert.deepEqual(h2.hobliOptions[0], { index: 1, text: "BIDADI", value: "20" });
  assert.deepEqual(h2.hobliOptions[1], { index: 2, text: "BIDADI", value: "21" });

  // 5. Overlapping Taluk requests reject the second request
  const p1 = mock.sendMessage({
    type: "SELECT_TALUK",
    payload: {
      requestId: 15,
      district: { index: 2, text: "RAMANAGARA", value: "29" },
      taluk: { index: 2, text: "RAMANAGARA", value: "99" }
    }
  });
  const p2 = mock.sendMessage({
    type: "SELECT_TALUK",
    payload: {
      requestId: 16,
      district: { index: 2, text: "RAMANAGARA", value: "29" },
      taluk: { index: 2, text: "RAMANAGARA", value: "99" }
    }
  });
  const [res1, res2] = await Promise.all([p1, p2]);
  assert.equal(res1.ok, true);
  assert.equal(res2.ok, false);
  assert.equal(res2.code, "OPERATION_IN_FLIGHT");

  console.log("Stage 4.2 fixture tests: ALL PASSED (5/5)");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
