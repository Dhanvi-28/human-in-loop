const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createIntegratedMockEnv({ hostname, pathname }) {
  let contentListener = null;
  let observerCallbacks = [];
  let fetchClickCount = 0;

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
    setDistrictIndex: (idx) => {
      distEl.selectedIndex = idx;
    },
    setYearIndex: (idx) => {
      yearEl.selectedIndex = idx;
    }
  };
}

async function runTests() {
  const mock = createIntegratedMockEnv({
    hostname: "127.0.0.1",
    pathname: "/tests/mock-bhoomi.html"
  });

  // 1. Disabled dropdown returns TARGET_UNAVAILABLE
  const disabledTaluk = await mock.sendMessage({
    type: "SELECT_TALUK",
    payload: {
      requestId: 1,
      district: { index: 0, text: "Select District", value: "0" },
      taluk: { index: 1, text: "PONNAMPETE", value: "4" }
    }
  });
  assert.equal(disabledTaluk.ok, false);
  assert.equal(disabledTaluk.code, "TARGET_UNAVAILABLE");

  // 2. Malformed payload returns structured error without throwing
  const malformed = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: null
  });
  assert.equal(malformed.ok, false);
  assert.equal(malformed.code, "INVALID_PROPERTY_CONFIG");

  // 3. Complete end-to-end flow: District -> Taluk -> Hobli -> Village -> Survey 45 -> GO -> Surnoc * -> Hissa 1 -> Period 41-100 -> Fetch -> Retry -> Next Year -> Previous Year -> Reset
  const cfg = {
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

  assert.equal(
    (await mock.sendMessage({ type: "SELECT_DISTRICT", payload: { requestId: 10, ...cfg.district } })).ok,
    true
  );
  assert.equal(
    (await mock.sendMessage({ type: "SELECT_TALUK", payload: { requestId: 11, ...cfg } })).ok,
    true
  );
  assert.equal(
    (await mock.sendMessage({ type: "SELECT_HOBLI", payload: { requestId: 12, ...cfg } })).ok,
    true
  );
  assert.equal(
    (await mock.sendMessage({ type: "SELECT_VILLAGE", payload: { requestId: 13, ...cfg } })).ok,
    true
  );
  assert.equal(
    (await mock.sendMessage({ type: "LOAD_PROPERTY_OPTIONS", payload: { requestId: 14, ...cfg } })).ok,
    true
  );
  assert.equal(
    (await mock.sendMessage({ type: "SELECT_SURNOC", payload: { requestId: 15, ...cfg } })).ok,
    true
  );
  assert.equal(
    (await mock.sendMessage({ type: "SELECT_HISSA", payload: { requestId: 16, ...cfg } })).ok,
    true
  );
  const periodRes = await mock.sendMessage({
    type: "SELECT_PERIOD",
    payload: { requestId: 17, ...cfg }
  });
  assert.equal(periodRes.ok, true);
  const years = periodRes.yearOptions;
  assert.deepEqual(years.map((y) => y.text), ["2018-2019", "2019-2020"]);

  // Transient fail on 2018-2019, Retry succeeds
  const failFirst = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: { requestId: 18, propertyConfig: cfg, availableYears: years, targetYear: years[0] }
  });
  assert.equal(failFirst.ok, false);

  const retryOk = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: { requestId: 19, propertyConfig: cfg, availableYears: years, targetYear: years[0] }
  });
  assert.equal(retryOk.ok, true);

  // Next Year (2019-2020)
  const nextOk = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: { requestId: 20, propertyConfig: cfg, availableYears: years, targetYear: years[1] }
  });
  assert.equal(nextOk.ok, true);

  // Previous Year (2018-2019)
  const prevOk = await mock.sendMessage({
    type: "FETCH_YEAR_DETAILS",
    payload: { requestId: 21, propertyConfig: cfg, availableYears: years, targetYear: years[0] }
  });
  assert.equal(prevOk.ok, true);

  // 4. Manual webpage modification during active session is caught
  mock.setDistrictIndex(1); // User manually changed District on webpage
  const manualDistChange = await mock.sendMessage({
    type: "VALIDATE_SESSION_STATE",
    payload: { propertyConfig: cfg, availableYears: years, targetYear: years[0] }
  });
  assert.equal(manualDistChange.ok, false);
  assert.equal(manualDistChange.code, "PARENT_SELECTION_MISMATCH");
  mock.setDistrictIndex(3);

  // 5. Manual year change on webpage is detected by VALIDATE_SESSION_STATE
  mock.setYearIndex(0);
  const manualYearChange = await mock.sendMessage({
    type: "VALIDATE_SESSION_STATE",
    payload: { propertyConfig: cfg, availableYears: years, targetYear: years[0] }
  });
  assert.equal(manualYearChange.ok, true);
  assert.equal(manualYearChange.isYearSelectedOnPage, false);

  // 6. Reset clears mock page
  const reset = await mock.sendMessage({ type: "RESET_MOCK_PORTAL" });
  assert.equal(reset.ok, true);

  console.log("Stage 6B reliability & E2E tests: ALL PASSED (6/6)");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
