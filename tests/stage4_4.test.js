const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createIntegratedMockEnv({ hostname, pathname }) {
  let contentListener = null;
  let observerCallbacks = [];
  let goClickCount = 0;

  function notifyObservers() {
    for (const cb of observerCallbacks.slice()) {
      cb();
    }
  }

  function makeSelect(id, options, disabled = false) {
    return {
      id,
      name: "",
      className: "form-control",
      disabled,
      selectedIndex: 0,
      attributes: {},
      options: options.map((o) => ({
        value: o.value,
        textContent: o.text
      })),
      setAttribute(k, v) {
        this.attributes[k] = v;
      },
      appendChild(opt) {
        this.options.push(opt);
      },
      dispatchEvent(evt) {
        if (evt.type === "change") {
          const onchange = this.attributes.onchange;
          if (onchange && onchange.includes("__doPostBack")) {
            const match = onchange.match(/__doPostBack\(\\?'([^'\\]+)/);
            if (match && typeof sandbox.window.__doPostBack === "function") {
              setTimeout(() => sandbox.window.__doPostBack(match[1]), 0);
            }
          }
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
  distEl.setAttribute(
    "onchange",
    "javascript:setTimeout('__doPostBack(\\'ctl00$MainContent$ddlODist\\',\\'\\')', 0)"
  );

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
  let surnocEl = makeSelect(
    "ctl00_MainContent_ddlOSurnocNo",
    [{ value: "Select Surnoc", text: "Select Surnoc" }],
    true
  );

  const surveyEl = {
    id: "ctl00_MainContent_txtOSurveyNo",
    disabled: true,
    value: "",
    dispatchEvent(evt) {
      if (evt.type === "change" && typeof sandbox.window.__doPostBack === "function") {
        // Reproduces exact inline setTimeout('__doPostBack(...)', 0) from mock-bhoomi.html
        setTimeout(
          () => sandbox.window.__doPostBack("ctl00$MainContent$txtOSurveyNo"),
          0
        );
      }
    }
  };

  let hangGo = false;
  const goBtnEl = {
    id: "ctl00_MainContent_btnOGO",
    disabled: false,
    listeners: {},
    addEventListener(type, fn) {
      this.listeners[type] = this.listeners[type] || [];
      this.listeners[type].push(fn);
    },
    click() {
      goClickCount += 1;
      if (hangGo) {
        return;
      }
      for (const fn of this.listeners.click || []) {
        fn({ preventDefault() {} });
      }
    }
  };

  const statusEl = {
    id: "mock-status",
    _text: "",
    get textContent() {
      return this._text;
    },
    set textContent(v) {
      this._text = String(v);
      notifyObservers();
    }
  };

  function makeContainer(getterSetter) {
    return {
      set textContent(_v) {},
      appendChild(node) {
        getterSetter(node);
        notifyObservers();
      }
    };
  }

  const containers = {
    "taluk-container": makeContainer((n) => {
      talukEl = n;
    }),
    "hobli-container": makeContainer((n) => {
      hobliEl = n;
    }),
    "village-container": makeContainer((n) => {
      villageEl = n;
    }),
    "surnoc-container": makeContainer((n) => {
      surnocEl = n;
    })
  };

  const tab3El = { id: "ctl00_MainContent_Tab3" };
  const formEl = { addEventListener() {} };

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
        this.cb = cb;
        observerCallbacks.push(cb);
      }
      observe() {}
      disconnect() {
        observerCallbacks = observerCallbacks.filter((x) => x !== this.cb);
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
      createElement(tag) {
        if (tag === "select") {
          return makeSelect("", [], false);
        }
        return { value: "", textContent: "" };
      },
      getElementById(id) {
        if (id === "ctl00_MainContent_ddlODist") return distEl;
        if (id === "ctl00_MainContent_ddlOTaluk") return talukEl;
        if (id === "ctl00_MainContent_ddlOHobli") return hobliEl;
        if (id === "ctl00_MainContent_ddlOVillage") return villageEl;
        if (id === "ctl00_MainContent_txtOSurveyNo") return surveyEl;
        if (id === "ctl00_MainContent_btnOGO") return goBtnEl;
        if (id === "ctl00_MainContent_ddlOSurnocNo") return surnocEl;
        if (id === "mock-status") return statusEl;
        if (id === "aspnetForm") return formEl;
        if (containers[id]) return containers[id];
        return null;
      },
      querySelector(selector) {
        if (selector === "#ctl00_MainContent_ddlODist") return distEl;
        if (selector === "#ctl00_MainContent_ddlOTaluk") return talukEl;
        if (selector === "#ctl00_MainContent_ddlOHobli") return hobliEl;
        if (selector === "#ctl00_MainContent_ddlOVillage") return villageEl;
        if (selector === "#ctl00_MainContent_txtOSurveyNo") return surveyEl;
        if (selector === "#ctl00_MainContent_btnOGO") return goBtnEl;
        if (selector === "#ctl00_MainContent_ddlOSurnocNo") return surnocEl;
        if (selector === "#ctl00_MainContent_Tab3") return tab3El;
        if (selector === "#mock-status") return statusEl;
        return null;
      }
    },
    chrome: {
      runtime: {
        onMessage: {
          addListener(fn) {
            contentListener = fn;
          }
        }
      }
    }
  };

  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, "mock-bhoomi.js"), "utf8"),
    sandbox
  );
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
      contentListener(msg, {}, resolve);
    });
  }

  return {
    sendMessage,
    getGoClickCount: () => goClickCount,
    getSurveyValue: () => String(surveyEl.value),
    isSurveyDisabled: () => surveyEl.disabled,
    isSurnocDisabled: () => surnocEl.disabled,
    setHangGo: (val) => {
      hangGo = val;
    }
  };
}

async function runTests() {
  // 1. Live portal automation blocking
  const liveMock = createIntegratedMockEnv({
    hostname: "landrecords.karnataka.gov.in",
    pathname: "/Service2/"
  });
  const liveVillage = await liveMock.sendMessage({
    type: "SELECT_VILLAGE",
    payload: { requestId: 1 }
  });
  assert.equal(liveVillage.ok, false);
  assert.equal(liveVillage.code, "LIVE_AUTOMATION_DISABLED");

  const liveGo = await liveMock.sendMessage({
    type: "LOAD_PROPERTY_OPTIONS",
    payload: { requestId: 2, surveyNo: "232" }
  });
  assert.equal(liveGo.ok, false);
  assert.equal(liveGo.code, "LIVE_AUTOMATION_DISABLED");

  const mock = createIntegratedMockEnv({
    hostname: "127.0.0.1",
    pathname: "/tests/mock-bhoomi.html"
  });

  // 2. Navigate KODAGU -> PONNAMPETE -> PONNAMPETE -> HATURU
  await mock.sendMessage({
    type: "SELECT_DISTRICT",
    payload: { requestId: 10, index: 3, text: "KODAGU", value: "25" }
  });
  await mock.sendMessage({
    type: "SELECT_TALUK",
    payload: {
      requestId: 11,
      district: { index: 3, text: "KODAGU", value: "25" },
      taluk: { index: 3, text: "PONNAMPETE", value: "4" }
    }
  });
  await mock.sendMessage({
    type: "SELECT_HOBLI",
    payload: {
      requestId: 12,
      district: { index: 3, text: "KODAGU", value: "25" },
      taluk: { index: 3, text: "PONNAMPETE", value: "4" },
      hobli: { index: 3, text: "PONNAMPETE", value: "5" }
    }
  });
  const vRes = await mock.sendMessage({
    type: "SELECT_VILLAGE",
    payload: {
      requestId: 13,
      district: { index: 3, text: "KODAGU", value: "25" },
      taluk: { index: 3, text: "PONNAMPETE", value: "4" },
      hobli: { index: 3, text: "PONNAMPETE", value: "5" },
      village: { index: 3, text: "HATURU", value: "1" }
    }
  });
  assert.equal(vRes.ok, true);
  assert.equal(mock.isSurveyDisabled(), false);

  // 3. Invalid Survey Number rejection
  const invalidSurvey = await mock.sendMessage({
    type: "LOAD_PROPERTY_OPTIONS",
    payload: {
      requestId: 14,
      district: { index: 3, text: "KODAGU", value: "25" },
      taluk: { index: 3, text: "PONNAMPETE", value: "4" },
      hobli: { index: 3, text: "PONNAMPETE", value: "5" },
      village: { index: 3, text: "HATURU", value: "1" },
      surveyNo: "0"
    }
  });
  assert.equal(invalidSurvey.ok, false);
  assert.equal(invalidSurvey.code, "INVALID_SURVEY_NUMBER");

  // 4. Multiple Survey Numbers (232, 101, 45) preserve exact Survey Number and click GO once each
  const expectedBySurvey = {
    "232": [
      { index: 1, text: "*", value: "*" },
      { index: 2, text: "*.", value: "*." }
    ],
    "101": [{ index: 1, text: "*", value: "*" }],
    "45": [
      { index: 1, text: "*", value: "*" },
      { index: 2, text: "A", value: "A" }
    ]
  };

  let reqId = 20;
  for (const [surveyNo, expectedOptions] of Object.entries(expectedBySurvey)) {
    const res = await mock.sendMessage({
      type: "LOAD_PROPERTY_OPTIONS",
      payload: {
        requestId: reqId++,
        district: { index: 3, text: "KODAGU", value: "25" },
        taluk: { index: 3, text: "PONNAMPETE", value: "4" },
        hobli: { index: 3, text: "PONNAMPETE", value: "5" },
        village: { index: 3, text: "HATURU", value: "1" },
        surveyNo
      }
    });
    assert.equal(res.ok, true, JSON.stringify(res));
    assert.equal(mock.getSurveyValue(), surveyNo);
    assert.deepEqual(res.surnocOptions, expectedOptions);
  }
  assert.equal(mock.getGoClickCount(), 3);

  // 5. Unavailable survey number returns PROPERTY_UNAVAILABLE (not timeout) & keeps entered value
  const unavailableRes = await mock.sendMessage({
    type: "LOAD_PROPERTY_OPTIONS",
    payload: {
      requestId: 30,
      district: { index: 3, text: "KODAGU", value: "25" },
      taluk: { index: 3, text: "PONNAMPETE", value: "4" },
      hobli: { index: 3, text: "PONNAMPETE", value: "5" },
      village: { index: 3, text: "HATURU", value: "1" },
      surveyNo: "9999"
    }
  });
  assert.equal(unavailableRes.ok, false);
  assert.equal(unavailableRes.code, "PROPERTY_UNAVAILABLE");
  assert.equal(mock.getSurveyValue(), "9999");

  // 6. Genuine timeout returns SURNOC_LOAD_TIMEOUT
  mock.setHangGo(true);
  const timeoutRes = await mock.sendMessage({
    type: "LOAD_PROPERTY_OPTIONS",
    payload: {
      requestId: 31,
      district: { index: 3, text: "KODAGU", value: "25" },
      taluk: { index: 3, text: "PONNAMPETE", value: "4" },
      hobli: { index: 3, text: "PONNAMPETE", value: "5" },
      village: { index: 3, text: "HATURU", value: "1" },
      surveyNo: "232",
      timeoutMs: 120
    }
  });
  assert.equal(timeoutRes.ok, false);
  assert.equal(timeoutRes.code, "SURNOC_LOAD_TIMEOUT");
  mock.setHangGo(false);

  // 7. Duplicate submission prevention (concurrent GO calls)
  const p1 = mock.sendMessage({
    type: "LOAD_PROPERTY_OPTIONS",
    payload: {
      requestId: 32,
      district: { index: 3, text: "KODAGU", value: "25" },
      taluk: { index: 3, text: "PONNAMPETE", value: "4" },
      hobli: { index: 3, text: "PONNAMPETE", value: "5" },
      village: { index: 3, text: "HATURU", value: "1" },
      surveyNo: "101"
    }
  });
  const p2 = mock.sendMessage({
    type: "LOAD_PROPERTY_OPTIONS",
    payload: {
      requestId: 33,
      district: { index: 3, text: "KODAGU", value: "25" },
      taluk: { index: 3, text: "PONNAMPETE", value: "4" },
      hobli: { index: 3, text: "PONNAMPETE", value: "5" },
      village: { index: 3, text: "HATURU", value: "1" },
      surveyNo: "232"
    }
  });
  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(r1.ok, true);
  assert.equal(mock.getSurveyValue(), "101");
  assert.equal(r2.ok, false);
  assert.equal(r2.code, "OPERATION_IN_FLIGHT");

  // 8. Downstream reset behaviour & second property with Survey Numbers 10 & 25
  await mock.sendMessage({
    type: "SELECT_DISTRICT",
    payload: { requestId: 40, index: 4, text: "RAMANAGARA", value: "29" }
  });
  assert.equal(mock.isSurveyDisabled(), true);
  assert.equal(mock.isSurnocDisabled(), true);

  await mock.sendMessage({
    type: "SELECT_TALUK",
    payload: {
      requestId: 41,
      district: { index: 4, text: "RAMANAGARA", value: "29" },
      taluk: { index: 5, text: "RAMANAGARA", value: "99" }
    }
  });
  await mock.sendMessage({
    type: "SELECT_HOBLI",
    payload: {
      requestId: 42,
      district: { index: 4, text: "RAMANAGARA", value: "29" },
      taluk: { index: 5, text: "RAMANAGARA", value: "99" },
      hobli: { index: 2, text: "BIDADI", value: "21" }
    }
  });
  await mock.sendMessage({
    type: "SELECT_VILLAGE",
    payload: {
      requestId: 43,
      district: { index: 4, text: "RAMANAGARA", value: "29" },
      taluk: { index: 5, text: "RAMANAGARA", value: "99" },
      hobli: { index: 2, text: "BIDADI", value: "21" },
      village: { index: 2, text: "ABBANAKUPPE", value: "11" }
    }
  });

  const ram10 = await mock.sendMessage({
    type: "LOAD_PROPERTY_OPTIONS",
    payload: {
      requestId: 44,
      district: { index: 4, text: "RAMANAGARA", value: "29" },
      taluk: { index: 5, text: "RAMANAGARA", value: "99" },
      hobli: { index: 2, text: "BIDADI", value: "21" },
      village: { index: 2, text: "ABBANAKUPPE", value: "11" },
      surveyNo: "10"
    }
  });
  assert.equal(ram10.ok, true);
  assert.equal(mock.getSurveyValue(), "10");
  assert.deepEqual(ram10.surnocOptions, [
    { index: 1, text: "*", value: "1" },
    { index: 2, text: "*", value: "2" }
  ]);

  const ram25 = await mock.sendMessage({
    type: "LOAD_PROPERTY_OPTIONS",
    payload: {
      requestId: 45,
      district: { index: 4, text: "RAMANAGARA", value: "29" },
      taluk: { index: 5, text: "RAMANAGARA", value: "99" },
      hobli: { index: 2, text: "BIDADI", value: "21" },
      village: { index: 2, text: "ABBANAKUPPE", value: "11" },
      surveyNo: "25"
    }
  });
  assert.equal(ram25.ok, true);
  assert.equal(mock.getSurveyValue(), "25");
  assert.deepEqual(ram25.surnocOptions, [{ index: 1, text: "*", value: "*" }]);

  console.log("Stage 4.4 integrated regression tests: ALL PASSED (8/8)");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
