const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createIntegratedMockEnv({ hostname, pathname }) {
  let contentListener = null;
  let observerCallbacks = [];
  let fetchClickCount = 0;
  let hangFetch = false;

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
      if (hangFetch) {
        return;
      }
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
    getResultTableVisible: () => resultTableEl.style.display !== "none",
    getResultTableRef: () => resultTableEl,
    getSurveyValue: () => String(surveyEl.value),
    setSurveyValueDirectly: (v) => {
      surveyEl.value = v;
    },
    setHangFetch: (v) => {
      hangFetch = v;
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
  const liveRes = await liveMock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: { requestId: 1 }
  });
  assert.equal(liveRes.ok, false);
  assert.equal(liveRes.code, "LIVE_AUTOMATION_DISABLED");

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
  const availableYears = periodRes.yearOptions;
  assert.equal(availableYears.length, 5);

  // 2. First-year fetch (2000-2001): exactly 1 Fetch click, fresh table visible
  const f1 = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: {
      requestId: 200,
      propertyConfig,
      availableYears,
      targetYear: availableYears[0]
    }
  });
  assert.equal(f1.ok, true);
  assert.equal(f1.outcome, "success");
  assert.equal(mock.getFetchClickCount(), 1);
  assert.equal(mock.getResultTableVisible(), true);
  assert.equal(mock.getSurveyValue(), "232");
  const tableRef1 = mock.getResultTableRef();

  // 3. Indefinite human review: wait 220ms and verify zero auto-fetches
  await new Promise((r) => setTimeout(r, 220));
  assert.equal(mock.getFetchClickCount(), 1);

  // 4. Next Year (2001-2002) with identical consecutive table contents replaces DOM node
  const f2 = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: {
      requestId: 201,
      propertyConfig,
      availableYears,
      targetYear: availableYears[1]
    }
  });
  assert.equal(f2.ok, true);
  assert.equal(f2.outcome, "success");
  assert.equal(mock.getFetchClickCount(), 2);
  assert.notEqual(mock.getResultTableRef(), tableRef1);

  // 5. Stale table rejection: hanging fetch must time out even though previous table is visible
  mock.setHangFetch(true);
  const fStale = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: {
      requestId: 202,
      propertyConfig,
      availableYears,
      targetYear: availableYears[2],
      timeoutMs: 120
    }
  });
  assert.equal(fStale.ok, false);
  assert.equal(fStale.code, "FETCH_TIMEOUT");
  mock.setHangFetch(false);

  // 6. Delayed response (2022-2023) succeeds
  const f3 = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: {
      requestId: 203,
      propertyConfig,
      availableYears,
      targetYear: availableYears[2]
    }
  });
  assert.equal(f3.ok, true);
  assert.equal(f3.outcome, "success");

  // 7. Confirmed no-record response (2024-2025)
  const f4 = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: {
      requestId: 204,
      propertyConfig,
      availableYears,
      targetYear: availableYears[3]
    }
  });
  assert.equal(f4.ok, true);
  assert.equal(f4.outcome, "no_records");
  assert.equal(mock.getResultTableVisible(), false);

  // 8. Final year (2025-2026) succeeds
  const f5 = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: {
      requestId: 205,
      propertyConfig,
      availableYears,
      targetYear: availableYears[4]
    }
  });
  assert.equal(f5.ok, true);
  assert.equal(f5.outcome, "success");

  // 9. Session restoration check does NOT trigger Fetch details
  const countBeforeRestore = mock.getFetchClickCount();
  const restoreRes = await mock.sendMessage({
    type: "VALIDATE_SESSION_STATE",
    payload: {
      propertyConfig,
      availableYears,
      targetYear: availableYears[4]
    }
  });
  assert.equal(restoreRes.ok, true);
  assert.equal(mock.getFetchClickCount(), countBeforeRestore);

  // 10. Property configuration mismatch rejection
  mock.setSurveyValueDirectly("888");
  const mismatchRes = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: {
      requestId: 206,
      propertyConfig,
      availableYears,
      targetYear: availableYears[4]
    }
  });
  assert.equal(mismatchRes.ok, false);
  assert.equal(mismatchRes.code, "SURVEY_VALUE_MISMATCH");
  mock.setSurveyValueDirectly("232");

  // 11. Duplicate/overlapping fetch prevention
  const p1 = mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: {
      requestId: 207,
      propertyConfig,
      availableYears,
      targetYear: availableYears[0]
    }
  });
  const p2 = mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: {
      requestId: 208,
      propertyConfig,
      availableYears,
      targetYear: availableYears[1]
    }
  });
  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, false);
  assert.equal(r2.code, "OPERATION_IN_FLIGHT");

  // 12. Request failure scenario (Survey 101 / 2025-2026)
  const failConfig = {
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
  const failPeriod = await setupProperty(mock, failConfig);
  const failFetch = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: {
      requestId: 209,
      propertyConfig: failConfig,
      availableYears: failPeriod.yearOptions,
      targetYear: failPeriod.yearOptions[0]
    }
  });
  assert.equal(failFetch.ok, false);
  assert.equal(failFetch.code, "FETCH_FAILED");

  console.log("Stage 5B fixture tests: ALL PASSED (12/12)");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
