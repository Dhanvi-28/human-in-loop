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

  let villageEl = makeSelect(
    "ctl00_MainContent_ddlOVillage",
    [{ value: "Select Village", text: "Select Village" }],
    true
  );

  const tab3El = { id: "ctl00_MainContent_Tab3" };

  const talukMap = {
    KODAGU: [
      { value: "0", text: "Select Taluk" },
      { value: "4", text: "PONNAMPETE" }
    ],
    RAMANAGARA: [
      { value: "0", text: "Select Taluk" },
      { value: "99", text: "RAMANAGARA" }
    ]
  };

  const hobliMap = {
    "KODAGU|4|PONNAMPETE": [
      { value: "0", text: "Select Hobli" },
      { value: "5", text: "PONNAMPETE" }
    ],
    "RAMANAGARA|99|RAMANAGARA": [
      { value: "0", text: "Select Hobli" },
      { value: "20", text: "BIDADI" },
      { value: "21", text: "BIDADI" }
    ]
  };

  const villageMap = {
    "KODAGU|4|PONNAMPETE|5|PONNAMPETE": [
      { value: "0", text: "Select Village" },
      { value: "12", text: "ARUVATTOKLU" },
      { value: "1", text: "HATURU" }
    ],
    "RAMANAGARA|99|RAMANAGARA|21|BIDADI": [
      { value: "0", text: "Select Village" },
      { value: "10", text: "ABBANAKUPPE" },
      { value: "11", text: "ABBANAKUPPE" }
    ]
  };

  function wireHobliChange() {
    hobliEl.onChangeCallback = () => {
      const d = distEl.options[distEl.selectedIndex];
      const t = talukEl.options[talukEl.selectedIndex];
      const h = hobliEl.options[hobliEl.selectedIndex];
      const key =
        d && t && h
          ? d.textContent +
            "|" +
            t.value +
            "|" +
            t.textContent +
            "|" +
            h.value +
            "|" +
            h.textContent
          : "";
      const nextVillages = villageMap[key] || [];
      setTimeout(() => {
        villageEl = makeSelect(
          "ctl00_MainContent_ddlOVillage",
          nextVillages,
          nextVillages.length === 0
        );
        if (observerCallback) {
          observerCallback();
        }
      }, 20);
    };
  }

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
        wireHobliChange();
        villageEl = makeSelect(
          "ctl00_MainContent_ddlOVillage",
          [{ value: "Select Village", text: "Select Village" }],
          true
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
      villageEl = makeSelect(
        "ctl00_MainContent_ddlOVillage",
        [{ value: "Select Village", text: "Select Village" }],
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
        if (selector === "#ctl00_MainContent_ddlOVillage") return villageEl;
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

  return {
    sendMessage,
    isVillageDisabled: () => villageEl.disabled
  };
}

async function runTests() {
  // 1. Live portal automation blocking
  const liveMock = createMockDom({
    hostname: "landrecords.karnataka.gov.in",
    pathname: "/Service2/"
  });
  const liveRes = await liveMock.sendMessage({
    type: "SELECT_HOBLI",
    payload: {
      requestId: 1,
      district: { index: 1, text: "KODAGU", value: "25" },
      taluk: { index: 1, text: "PONNAMPETE", value: "4" },
      hobli: { index: 1, text: "PONNAMPETE", value: "5" }
    }
  });
  assert.equal(liveRes.ok, false);
  assert.equal(liveRes.code, "LIVE_AUTOMATION_DISABLED");

  const mock = createMockDom({
    hostname: "127.0.0.1",
    pathname: "/tests/mock-bhoomi.html"
  });

  // 2. Successful Hobli-to-Village loading
  await mock.sendMessage({
    type: "SELECT_DISTRICT",
    payload: { requestId: 10, index: 1, text: "KODAGU", value: "25" }
  });
  await mock.sendMessage({
    type: "SELECT_TALUK",
    payload: {
      requestId: 11,
      district: { index: 1, text: "KODAGU", value: "25" },
      taluk: { index: 1, text: "PONNAMPETE", value: "4" }
    }
  });
  const v1 = await mock.sendMessage({
    type: "SELECT_HOBLI",
    payload: {
      requestId: 12,
      district: { index: 1, text: "KODAGU", value: "25" },
      taluk: { index: 1, text: "PONNAMPETE", value: "4" },
      hobli: { index: 1, text: "PONNAMPETE", value: "5" }
    }
  });
  assert.equal(v1.ok, true);
  assert.equal(v1.villageOptions.length, 2);
  assert.deepEqual(v1.villageOptions[1], {
    index: 2,
    text: "HATURU",
    value: "1"
  });
  assert.equal(mock.isVillageDisabled(), false);

  // 3. Parent selection mismatch (wrong Taluk)
  const mismatchRes = await mock.sendMessage({
    type: "SELECT_HOBLI",
    payload: {
      requestId: 13,
      district: { index: 1, text: "KODAGU", value: "25" },
      taluk: { index: 2, text: "OTHER", value: "9" },
      hobli: { index: 1, text: "PONNAMPETE", value: "5" }
    }
  });
  assert.equal(mismatchRes.ok, false);
  assert.equal(mismatchRes.code, "OPTION_NOT_FOUND");

  // 4. Downstream reset behaviour when parent District changes
  await mock.sendMessage({
    type: "SELECT_DISTRICT",
    payload: { requestId: 14, index: 2, text: "RAMANAGARA", value: "29" }
  });
  assert.equal(mock.isVillageDisabled(), true);

  // 5. Duplicate Hobli & duplicate Village option handling
  await mock.sendMessage({
    type: "SELECT_TALUK",
    payload: {
      requestId: 15,
      district: { index: 2, text: "RAMANAGARA", value: "29" },
      taluk: { index: 1, text: "RAMANAGARA", value: "99" }
    }
  });
  const v2 = await mock.sendMessage({
    type: "SELECT_HOBLI",
    payload: {
      requestId: 16,
      district: { index: 2, text: "RAMANAGARA", value: "29" },
      taluk: { index: 1, text: "RAMANAGARA", value: "99" },
      hobli: { index: 2, text: "BIDADI", value: "21" }
    }
  });
  assert.equal(v2.ok, true);
  assert.equal(v2.villageOptions.length, 2);
  assert.deepEqual(v2.villageOptions[0], {
    index: 1,
    text: "ABBANAKUPPE",
    value: "10"
  });
  assert.deepEqual(v2.villageOptions[1], {
    index: 2,
    text: "ABBANAKUPPE",
    value: "11"
  });

  // 6. Overlapping operations reject concurrent SELECT_HOBLI
  const p1 = mock.sendMessage({
    type: "SELECT_HOBLI",
    payload: {
      requestId: 17,
      district: { index: 2, text: "RAMANAGARA", value: "29" },
      taluk: { index: 1, text: "RAMANAGARA", value: "99" },
      hobli: { index: 2, text: "BIDADI", value: "21" }
    }
  });
  const p2 = mock.sendMessage({
    type: "SELECT_HOBLI",
    payload: {
      requestId: 18,
      district: { index: 2, text: "RAMANAGARA", value: "29" },
      taluk: { index: 1, text: "RAMANAGARA", value: "99" },
      hobli: { index: 2, text: "BIDADI", value: "21" }
    }
  });
  const [res1, res2] = await Promise.all([p1, p2]);
  assert.equal(res1.ok, true);
  assert.equal(res2.ok, false);
  assert.equal(res2.code, "OPERATION_IN_FLIGHT");

  console.log("Stage 4.3 fixture tests: ALL PASSED (6/6)");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
