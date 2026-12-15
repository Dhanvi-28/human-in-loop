const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createIntegratedMockEnv({ hostname, pathname }) {
  let contentListener = null;
  let observerCallbacks = [];
  let fetchClickCount = 0;
  let hangYearPostback = false;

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
              if (hangYearPostback && match[1] === "ctl00$MainContent$ddlOYear") {
                return;
              }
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
  let hissaEl = makeSelect(
    "ctl00_MainContent_ddlOHissaNo",
    [{ value: "Select Hissa", text: "Select Hissa" }],
    true
  );
  let periodEl = makeSelect(
    "ctl00_MainContent_ddlOPeriod",
    [{ value: "Select Period", text: "Select Period" }],
    true
  );
  let yearEl = makeSelect(
    "ctl00_MainContent_ddlOYear",
    [{ value: "Select Year", text: "Select Year" }],
    true
  );

  const surveyEl = {
    id: "ctl00_MainContent_txtOSurveyNo",
    disabled: true,
    value: "",
    dispatchEvent(evt) {
      if (evt.type === "change" && typeof sandbox.window.__doPostBack === "function") {
        setTimeout(
          () => sandbox.window.__doPostBack("ctl00$MainContent$txtOSurveyNo"),
          0
        );
      }
    }
  };

  const goBtnEl = {
    id: "ctl00_MainContent_btnOGO",
    disabled: false,
    listeners: {},
    addEventListener(type, fn) {
      this.listeners[type] = this.listeners[type] || [];
      this.listeners[type].push(fn);
    },
    click() {
      for (const fn of this.listeners.click || []) {
        fn({ preventDefault() {} });
      }
    }
  };

  const fetchBtnEl = {
    id: "ctl00_MainContent_btnOFetchDetails",
    disabled: true,
    addEventListener() {},
    click() {
      fetchClickCount += 1;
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
    }),
    "hissa-container": makeContainer((n) => {
      hissaEl = n;
    }),
    "period-container": makeContainer((n) => {
      periodEl = n;
    }),
    "year-container": makeContainer((n) => {
      yearEl = n;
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
        if (id === "ctl00_MainContent_ddlOHissaNo") return hissaEl;
        if (id === "ctl00_MainContent_ddlOPeriod") return periodEl;
        if (id === "ctl00_MainContent_ddlOYear") return yearEl;
        if (id === "ctl00_MainContent_btnOFetchDetails") return fetchBtnEl;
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
        if (selector === "#ctl00_MainContent_ddlOHissaNo") return hissaEl;
        if (selector === "#ctl00_MainContent_ddlOPeriod") return periodEl;
        if (selector === "#ctl00_MainContent_ddlOYear") return yearEl;
        if (selector === "#ctl00_MainContent_btnOFetchDetails") return fetchBtnEl;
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
    getFetchClickCount: () => fetchClickCount,
    isFetchDisabled: () => fetchBtnEl.disabled,
    getSelectedYearMeta: () => {
      const opt = yearEl.options[yearEl.selectedIndex];
      return {
        index: yearEl.selectedIndex,
        text: opt ? opt.textContent : "",
        value: opt ? opt.value : ""
      };
    },
    getSurveyValue: () => String(surveyEl.value),
    setSurveyValueDirectly: (val) => {
      surveyEl.value = val;
    },
    setHangYearPostback: (flag) => {
      hangYearPostback = flag;
    }
  };
}

async function setupProperty(mock, propertyConfig) {
  await mock.sendMessage({
    type: "SELECT_DISTRICT",
    payload: { requestId: 100, ...propertyConfig.district }
  });
  await mock.sendMessage({
    type: "SELECT_TALUK",
    payload: { requestId: 101, ...propertyConfig }
  });
  await mock.sendMessage({
    type: "SELECT_HOBLI",
    payload: { requestId: 102, ...propertyConfig }
  });
  await mock.sendMessage({
    type: "SELECT_VILLAGE",
    payload: { requestId: 103, ...propertyConfig }
  });
  await mock.sendMessage({
    type: "LOAD_PROPERTY_OPTIONS",
    payload: { requestId: 104, ...propertyConfig }
  });
  await mock.sendMessage({
    type: "SELECT_SURNOC",
    payload: { requestId: 105, ...propertyConfig }
  });
  await mock.sendMessage({
    type: "SELECT_HISSA",
    payload: { requestId: 106, ...propertyConfig }
  });
  return mock.sendMessage({
    type: "SELECT_PERIOD",
    payload: { requestId: 107, ...propertyConfig }
  });
}

async function runTests() {
  // 1. Live portal automation blocking
  const liveMock = createIntegratedMockEnv({
    hostname: "landrecords.karnataka.gov.in",
    pathname: "/Service2/"
  });
  const liveSelectYear = await liveMock.sendMessage({
    type: "VALIDATE_AND_SELECT_YEAR",
    payload: { requestId: 1 }
  });
  assert.equal(liveSelectYear.ok, false);
  assert.equal(liveSelectYear.code, "LIVE_AUTOMATION_DISABLED");

  const liveValidateSession = await liveMock.sendMessage({
    type: "VALIDATE_SESSION_STATE",
    payload: {}
  });
  assert.equal(liveValidateSession.ok, false);
  assert.equal(liveValidateSession.code, "LIVE_AUTOMATION_DISABLED");

  const mock = createIntegratedMockEnv({
    hostname: "127.0.0.1",
    pathname: "/tests/mock-bhoomi.html"
  });

  const propertyConfig = {
    district: { index: 3, text: "KODAGU", value: "25" },
    taluk: { index: 3, text: "PONNAMPETE", value: "4" },
    hobli: { index: 3, text: "PONNAMPETE", value: "5" },
    village: { index: 3, text: "HATURU", value: "1" },
    surveyNo: "232",
    surnoc: { index: 1, text: "*", value: "*" },
    hissa: { index: 1, text: "24", value: "281" },
    period: {
      index: 1,
      text: "2001-06-06 00:00:00 To Till Date (2025-2026)",
      value: "1-78943"
    }
  };

  const periodRes = await setupProperty(mock, propertyConfig);
  assert.equal(periodRes.ok, true);
  const availableYears = periodRes.yearOptions;
  assert.equal(availableYears.length, 5);
  assert.deepEqual(availableYears[0], {
    index: 5,
    text: "2000-2001",
    value: "101"
  });

  // 2. Successful oldest-year selection, Fetch button enabled, Fetch NOT clicked, Survey preserved
  const selectRes = await mock.sendMessage({
    type: "VALIDATE_AND_SELECT_YEAR",
    payload: {
      requestId: 200,
      propertyConfig,
      availableYears,
      targetYear: availableYears[0]
    }
  });
  assert.equal(selectRes.ok, true);
  assert.deepEqual(mock.getSelectedYearMeta(), {
    index: 5,
    text: "2000-2001",
    value: "101"
  });
  assert.equal(mock.isFetchDisabled(), false);
  assert.equal(mock.getFetchClickCount(), 0);
  assert.equal(mock.getSurveyValue(), "232");

  // 3. Session state validation succeeds when DOM matches
  const restoreOk = await mock.sendMessage({
    type: "VALIDATE_SESSION_STATE",
    payload: {
      propertyConfig,
      availableYears,
      targetYear: availableYears[0]
    }
  });
  assert.equal(restoreOk.ok, true);
  assert.equal(restoreOk.isYearSelectedOnPage, true);
  assert.equal(restoreOk.isFetchReady, true);

  // 4. Changed Year options rejection
  const changedYearsRes = await mock.sendMessage({
    type: "VALIDATE_AND_SELECT_YEAR",
    payload: {
      requestId: 201,
      propertyConfig,
      availableYears: availableYears.slice(0, 4),
      targetYear: availableYears[0]
    }
  });
  assert.equal(changedYearsRes.ok, false);
  assert.equal(changedYearsRes.code, "YEAR_OPTIONS_CHANGED");

  // 5. Changed property rejection (Survey Number modified on page)
  mock.setSurveyValueDirectly("999");
  const changedPropRes = await mock.sendMessage({
    type: "VALIDATE_AND_SELECT_YEAR",
    payload: {
      requestId: 202,
      propertyConfig,
      availableYears,
      targetYear: availableYears[0]
    }
  });
  assert.equal(changedPropRes.ok, false);
  assert.equal(changedPropRes.code, "SURVEY_VALUE_MISMATCH");

  // Session restoration also rejects stale webpage state
  const restoreStale = await mock.sendMessage({
    type: "VALIDATE_SESSION_STATE",
    payload: {
      propertyConfig,
      availableYears,
      targetYear: availableYears[0]
    }
  });
  assert.equal(restoreStale.ok, false);
  assert.equal(restoreStale.code, "SURVEY_VALUE_MISMATCH");
  mock.setSurveyValueDirectly("232");

  // 6. Overlapping operation prevention
  const p1 = mock.sendMessage({
    type: "VALIDATE_AND_SELECT_YEAR",
    payload: {
      requestId: 203,
      propertyConfig,
      availableYears,
      targetYear: availableYears[0]
    }
  });
  const p2 = mock.sendMessage({
    type: "VALIDATE_AND_SELECT_YEAR",
    payload: {
      requestId: 204,
      propertyConfig,
      availableYears,
      targetYear: availableYears[0]
    }
  });
  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, false);
  assert.equal(r2.code, "OPERATION_IN_FLIGHT");

  // 7. Year selection timeout handling
  mock.setHangYearPostback(true);
  const timeoutRes = await mock.sendMessage({
    type: "VALIDATE_AND_SELECT_YEAR",
    payload: {
      requestId: 205,
      propertyConfig,
      availableYears,
      targetYear: availableYears[0],
      timeoutMs: 120
    }
  });
  assert.equal(timeoutRes.ok, false);
  assert.equal(timeoutRes.code, "YEAR_SELECT_TIMEOUT");
  mock.setHangYearPostback(false);

  // 8. Single-year period (12-4942 -> 2015-2016)
  const singleConfig = {
    ...propertyConfig,
    period: {
      index: 3,
      text: "2001-06-06 00:00:00 To Till Date (2015-2016)",
      value: "12-4942"
    }
  };
  const singlePeriodRes = await mock.sendMessage({
    type: "SELECT_PERIOD",
    payload: { requestId: 206, ...singleConfig }
  });
  assert.equal(singlePeriodRes.ok, true);
  assert.equal(singlePeriodRes.yearOptions.length, 1);

  const singleYearSelect = await mock.sendMessage({
    type: "VALIDATE_AND_SELECT_YEAR",
    payload: {
      requestId: 207,
      propertyConfig: singleConfig,
      availableYears: singlePeriodRes.yearOptions,
      targetYear: singlePeriodRes.yearOptions[0]
    }
  });
  assert.equal(singleYearSelect.ok, true);
  assert.deepEqual(mock.getSelectedYearMeta(), {
    index: 1,
    text: "2015-2016",
    value: "116"
  });
  assert.equal(mock.getFetchClickCount(), 0);

  console.log("Stage 5A fixture tests: ALL PASSED (8/8)");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
