const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createIntegratedMockEnv({ hostname, pathname }) {
  let contentListener = null;
  let observerCallbacks = [];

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
  let hissaEl = makeSelect(
    "ctl00_MainContent_ddlOHissaNo",
    [{ value: "Select Hissa", text: "Select Hissa" }],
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
    getSurveyValue: () => String(surveyEl.value),
    isHissaDisabled: () => hissaEl.disabled
  };
}

async function runTests() {
  // 1. Live portal automation blocking
  const liveMock = createIntegratedMockEnv({
    hostname: "landrecords.karnataka.gov.in",
    pathname: "/Service2/"
  });
  const liveRes = await liveMock.sendMessage({
    type: "SELECT_SURNOC",
    payload: { requestId: 1, surveyNo: "232" }
  });
  assert.equal(liveRes.ok, false);
  assert.equal(liveRes.code, "LIVE_AUTOMATION_DISABLED");

  const mock = createIntegratedMockEnv({
    hostname: "127.0.0.1",
    pathname: "/tests/mock-bhoomi.html"
  });

  // Setup KODAGU -> PONNAMPETE -> PONNAMPETE -> HATURU -> 232 -> GO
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
  await mock.sendMessage({
    type: "SELECT_VILLAGE",
    payload: {
      requestId: 13,
      district: { index: 3, text: "KODAGU", value: "25" },
      taluk: { index: 3, text: "PONNAMPETE", value: "4" },
      hobli: { index: 3, text: "PONNAMPETE", value: "5" },
      village: { index: 3, text: "HATURU", value: "1" }
    }
  });
  await mock.sendMessage({
    type: "LOAD_PROPERTY_OPTIONS",
    payload: {
      requestId: 14,
      district: { index: 3, text: "KODAGU", value: "25" },
      taluk: { index: 3, text: "PONNAMPETE", value: "4" },
      hobli: { index: 3, text: "PONNAMPETE", value: "5" },
      village: { index: 3, text: "HATURU", value: "1" },
      surveyNo: "232"
    }
  });

  // 2. Wildcard "*" Surnoc selection + duplicate Hissa labels preserved + Survey Number preserved
  const h1 = await mock.sendMessage({
    type: "SELECT_SURNOC",
    payload: {
      requestId: 15,
      district: { index: 3, text: "KODAGU", value: "25" },
      taluk: { index: 3, text: "PONNAMPETE", value: "4" },
      hobli: { index: 3, text: "PONNAMPETE", value: "5" },
      village: { index: 3, text: "HATURU", value: "1" },
      surveyNo: "232",
      surnoc: { index: 1, text: "*", value: "*" }
    }
  });
  assert.equal(h1.ok, true);
  assert.equal(mock.getSurveyValue(), "232");
  assert.equal(mock.isHissaDisabled(), false);
  assert.equal(h1.hissaOptions.length, 6);
  assert.deepEqual(h1.hissaOptions[1], { index: 2, text: "22", value: "796" });
  assert.deepEqual(h1.hissaOptions[2], { index: 3, text: "22", value: "800" });

  // 3. Unavailable Hissa records for Surnoc "*." returns HISSA_UNAVAILABLE
  const unavailHissa = await mock.sendMessage({
    type: "SELECT_SURNOC",
    payload: {
      requestId: 16,
      district: { index: 3, text: "KODAGU", value: "25" },
      taluk: { index: 3, text: "PONNAMPETE", value: "4" },
      hobli: { index: 3, text: "PONNAMPETE", value: "5" },
      village: { index: 3, text: "HATURU", value: "1" },
      surveyNo: "232",
      surnoc: { index: 2, text: "*.", value: "*." }
    }
  });
  assert.equal(unavailHissa.ok, false);
  assert.equal(unavailHissa.code, "HISSA_UNAVAILABLE");
  assert.equal(mock.isHissaDisabled(), true);

  // 4. Parent mismatch rejection (wrong Survey Number)
  const badSurvey = await mock.sendMessage({
    type: "SELECT_SURNOC",
    payload: {
      requestId: 17,
      district: { index: 3, text: "KODAGU", value: "25" },
      taluk: { index: 3, text: "PONNAMPETE", value: "4" },
      hobli: { index: 3, text: "PONNAMPETE", value: "5" },
      village: { index: 3, text: "HATURU", value: "1" },
      surveyNo: "101",
      surnoc: { index: 1, text: "*", value: "*" }
    }
  });
  assert.equal(badSurvey.ok, false);
  assert.equal(badSurvey.code, "SURVEY_VALUE_MISMATCH");

  // 5. Overlapping operation prevention
  const p1 = mock.sendMessage({
    type: "SELECT_SURNOC",
    payload: {
      requestId: 18,
      district: { index: 3, text: "KODAGU", value: "25" },
      taluk: { index: 3, text: "PONNAMPETE", value: "4" },
      hobli: { index: 3, text: "PONNAMPETE", value: "5" },
      village: { index: 3, text: "HATURU", value: "1" },
      surveyNo: "232",
      surnoc: { index: 1, text: "*", value: "*" }
    }
  });
  const p2 = mock.sendMessage({
    type: "SELECT_SURNOC",
    payload: {
      requestId: 19,
      district: { index: 3, text: "KODAGU", value: "25" },
      taluk: { index: 3, text: "PONNAMPETE", value: "4" },
      hobli: { index: 3, text: "PONNAMPETE", value: "5" },
      village: { index: 3, text: "HATURU", value: "1" },
      surveyNo: "232",
      surnoc: { index: 1, text: "*", value: "*" }
    }
  });
  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(r1.ok, true, JSON.stringify(r1));
  assert.equal(r2.ok, false);
  assert.equal(r2.code, "OPERATION_IN_FLIGHT");

  // 6. Downstream reset when District changes
  await mock.sendMessage({
    type: "SELECT_DISTRICT",
    payload: { requestId: 20, index: 4, text: "RAMANAGARA", value: "29" }
  });
  assert.equal(mock.isHissaDisabled(), true);

  console.log("Stage 4.5 fixture tests: ALL PASSED (6/6)");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
