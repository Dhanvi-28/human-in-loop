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

  function makeElement(tag, id) {
    return {
      tagName: tag.toUpperCase(),
      id: id || "",
      style: {},
      children: [],
      _text: "",
      appendChild(child) {
        this.children.push(child);
      },
      get textContent() {
        return this._text;
      },
      set textContent(v) {
        this._text = String(v);
        if (this._text === "") {
          this.children = [];
        }
        notifyObservers();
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

  let resultTableEl = makeElement("table", "ctl00_MainContent_grdOldOwnerDetails");
  resultTableEl.style.display = "none";
  const resultMessageEl = makeElement("div", "result-message");
  const statusEl = makeElement("div", "mock-status");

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
    listeners: {},
    addEventListener(type, fn) {
      this.listeners[type] = this.listeners[type] || [];
      this.listeners[type].push(fn);
    },
    click() {
      fetchClickCount += 1;
      for (const fn of this.listeners.click || []) {
        fn({ preventDefault() {} });
      }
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
    }),
    "result-container": makeContainer((n) => {
      resultTableEl = n;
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
      getComputedStyle(el) {
        if (el && el.style && el.style.display === "none") {
          return { display: "none", visibility: "visible" };
        }
        return { display: "block", visibility: "visible" };
      }
    },
    document: {
      body: {},
      createElement(tag) {
        if (tag === "select") {
          return makeSelect("", [], false);
        }
        return makeElement(tag);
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
        if (id === "ctl00_MainContent_grdOldOwnerDetails") return resultTableEl;
        if (id === "result-message") return resultMessageEl;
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
        if (selector === "#ctl00_MainContent_grdOldOwnerDetails") return resultTableEl;
        if (selector === "#result-message") return resultMessageEl;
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
    getDistrictIndex: () => distEl.selectedIndex,
    getSurveyValue: () => String(surveyEl.value),
    isTalukDisabled: () => talukEl.disabled,
    isFetchDisabled: () => fetchBtnEl.disabled,
    getResultTableVisible: () => resultTableEl.style.display !== "none",
    setHangYearPostback: (v) => {
      hangYearPostback = v;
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
  // 1. Live portal automation blocking for RESET_MOCK_PORTAL
  const liveMock = createIntegratedMockEnv({
    hostname: "landrecords.karnataka.gov.in",
    pathname: "/Service2/"
  });
  const liveReset = await liveMock.sendMessage({ type: "RESET_MOCK_PORTAL" });
  assert.equal(liveReset.ok, false);
  assert.equal(liveReset.code, "LIVE_AUTOMATION_DISABLED");

  const mock = createIntegratedMockEnv({
    hostname: "127.0.0.1",
    pathname: "/tests/mock-bhoomi.html"
  });

  // 2. Transient failure & Retry recovery (Survey 45 / 2018-2019 fails once, succeeds on Retry)
  const transientConfig = {
    district: { index: 3, text: "KODAGU", value: "25" },
    taluk: { index: 3, text: "PONNAMPETE", value: "4" },
    hobli: { index: 3, text: "PONNAMPETE", value: "5" },
    village: { index: 3, text: "HATURU", value: "1" },
    surveyNo: "45",
    surnoc: { index: 1, text: "*", value: "*" },
    hissa: { index: 1, text: "1", value: "201" },
    period: {
      index: 1,
      text: "2012-04-01 00:00:00 To 2020-03-31 00:00:00 (2019-2020)",
      value: "41-100"
    }
  };
  const p45 = await setupProperty(mock, transientConfig);
  const years45 = p45.yearOptions; // [2018-2019, 2019-2020]

  const firstAttempt = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: {
      requestId: 200,
      propertyConfig: transientConfig,
      availableYears: years45,
      targetYear: years45[0]
    }
  });
  assert.equal(firstAttempt.ok, false);
  assert.equal(firstAttempt.code, "FETCH_FAILED");

  // Retry same year (index 0) -> succeeds!
  const retryAttempt = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: {
      requestId: 201,
      propertyConfig: transientConfig,
      availableYears: years45,
      targetYear: years45[0]
    }
  });
  assert.equal(retryAttempt.ok, true);
  assert.equal(retryAttempt.outcome, "success");
  assert.equal(retryAttempt.selectedYear.text, "2018-2019");

  // Advance to 2019-2020, then Previous Year back to 2018-2019
  const next45 = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: {
      requestId: 202,
      propertyConfig: transientConfig,
      availableYears: years45,
      targetYear: years45[1]
    }
  });
  assert.equal(next45.ok, true);

  const prev45 = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: {
      requestId: 203,
      propertyConfig: transientConfig,
      availableYears: years45,
      targetYear: years45[0]
    }
  });
  assert.equal(prev45.ok, true);
  assert.equal(prev45.selectedYear.text, "2018-2019");
  assert.equal(mock.getSurveyValue(), "45");

  // 3. Retry after year-selection failure
  mock.setHangYearPostback(true);
  const yearFail = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: {
      requestId: 204,
      propertyConfig: transientConfig,
      availableYears: years45,
      targetYear: years45[1],
      timeoutMs: 120
    }
  });
  assert.equal(yearFail.ok, false);
  assert.equal(yearFail.code, "FETCH_TIMEOUT");
  mock.setHangYearPostback(false);

  const yearRetry = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: {
      requestId: 205,
      propertyConfig: transientConfig,
      availableYears: years45,
      targetYear: years45[1]
    }
  });
  assert.equal(yearRetry.ok, true);

  // 4. Permanent failure & repeated Retry (Survey 101 / 2025-2026)
  await mock.sendMessage({ type: "RESET_MOCK_PORTAL" });
  const permConfig = {
    district: { index: 3, text: "KODAGU", value: "25" },
    taluk: { index: 3, text: "PONNAMPETE", value: "4" },
    hobli: { index: 3, text: "PONNAMPETE", value: "5" },
    village: { index: 3, text: "HATURU", value: "1" },
    surveyNo: "101",
    surnoc: { index: 1, text: "*", value: "*" },
    hissa: { index: 1, text: "1", value: "101" },
    period: {
      index: 1,
      text: "2010-01-01 00:00:00 To Till Date (2025-2026)",
      value: "31-100"
    }
  };
  const p101 = await setupProperty(mock, permConfig);
  const fail1 = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: {
      requestId: 206,
      propertyConfig: permConfig,
      availableYears: p101.yearOptions,
      targetYear: p101.yearOptions[0]
    }
  });
  assert.equal(fail1.ok, false);
  assert.equal(fail1.code, "FETCH_FAILED");

  const fail2 = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: {
      requestId: 207,
      propertyConfig: permConfig,
      availableYears: p101.yearOptions,
      targetYear: p101.yearOptions[0]
    }
  });
  assert.equal(fail2.ok, false);
  assert.equal(fail2.code, "FETCH_FAILED");

  // 5. Complete property reset & starting a second property session (BAGALKOTE / BADAMI / 12)
  const resetRes = await mock.sendMessage({ type: "RESET_MOCK_PORTAL" });
  assert.equal(resetRes.ok, true);
  assert.equal(mock.getDistrictIndex(), 0);
  assert.equal(mock.getSurveyValue(), "");
  assert.equal(mock.isTalukDisabled(), true);
  assert.equal(mock.isFetchDisabled(), true);
  assert.equal(mock.getResultTableVisible(), false);

  const bagalkoteConfig = {
    district: { index: 1, text: "BAGALKOTE", value: "2" },
    taluk: { index: 1, text: "BADAMI", value: "1" },
    hobli: { index: 1, text: "BADAMI HOBLI", value: "1" },
    village: { index: 1, text: "BADAMI HOBLI VILLAGE", value: "1" },
    surveyNo: "12",
    surnoc: { index: 1, text: "*", value: "*" },
    hissa: { index: 1, text: "1", value: "601" },
    period: {
      index: 1,
      text: "2015-01-01 00:00:00 To Till Date (2025-2026)",
      value: "61-100"
    }
  };
  const pBag = await setupProperty(mock, bagalkoteConfig);
  const fBag = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: {
      requestId: 208,
      propertyConfig: bagalkoteConfig,
      availableYears: pBag.yearOptions,
      targetYear: pBag.yearOptions[0]
    }
  });
  assert.equal(fBag.ok, true);
  assert.equal(fBag.outcome, "success");
  assert.equal(mock.getSurveyValue(), "12");

  console.log("Stage 5C fixture tests: ALL PASSED (8/8)");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
