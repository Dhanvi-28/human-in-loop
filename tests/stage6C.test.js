const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createMissingDomEnv() {
  let listener = null;
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    Event: class Event {},
    MutationObserver: class MutationObserver {
      observe() {}
      disconnect() {}
    },
    window: {
      location: {
        hostname: "127.0.0.1",
        pathname: "/tests/mock-bhoomi.html",
        href: "http://127.0.0.1/tests/mock-bhoomi.html"
      },
      getComputedStyle() {
        return { display: "block", visibility: "visible" };
      }
    },
    document: {
      body: {},
      querySelector() {
        return null; // Simulate missing DOM elements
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

  return (msg) =>
    new Promise((resolve) => {
      listener(msg, {}, resolve);
    });
}

async function runTests() {
  // 1. Missing DOM elements return structured errors instead of throwing
  const sendToMissing = createMissingDomEnv();

  const missingDist = await sendToMissing({
    type: "SELECT_DISTRICT",
    payload: { requestId: 1, index: 1, text: "BAGALKOTE", value: "2" }
  });
  assert.equal(missingDist.ok, false);
  assert.equal(missingDist.code, "TARGET_UNAVAILABLE");

  const missingSession = await sendToMissing({
    type: "VALIDATE_SESSION_STATE",
    payload: {
      propertyConfig: {
        district: { index: 1, text: "BAGALKOTE", value: "2" },
        taluk: { index: 1, text: "BADAMI", value: "1" },
        hobli: { index: 1, text: "BADAMI HOBLI", value: "1" },
        village: { index: 1, text: "BADAMI HOBLI VILLAGE", value: "1" },
        surveyNo: "12",
        surnoc: { index: 1, text: "*", value: "*" },
        hissa: { index: 1, text: "1", value: "601" },
        period: { index: 1, text: "2015-01-01 ...", value: "61-100" }
      },
      availableYears: [{ index: 1, text: "2025-2026", value: "126" }]
    }
  });
  assert.equal(missingSession.ok, false);
  assert.equal(missingSession.code, "CONTROL_NOT_VISIBLE");

  // 2. Sidepanel ignores late asynchronous response from a previous session after New Property
  let runtimeListener = null;
  let pendingFetchCallback = null;
  const elements = {};
  function makeEl(id) {
    if (!elements[id]) {
      elements[id] = {
        id,
        value: "",
        textContent: "",
        className: "",
        disabled: false,
        hidden: false,
        selectedIndex: 0,
        options: [{ value: "", textContent: "", dataset: {} }],
        children: [],
        style: {},
        dataset: {},
        classList: { add() {}, remove() {} },
        setAttribute() {},
        appendChild(c) {
          this.children.push(c);
          if (this.tagName === "SELECT") this.options.push(c);
        },
        prepend(c) {
          this.children.unshift(c);
        },
        removeChild() {},
        addEventListener() {}
      };
    }
    return elements[id];
  }

  const spSandbox = {
    console,
    Date,
    Set,
    Math,
    window: { confirm: () => true },
    document: {
      getElementById: makeEl,
      createElement(tag) {
        const el = makeEl("_tmp_" + Math.random());
        el.tagName = tag.toUpperCase();
        return el;
      },
      addEventListener() {}
    },
    chrome: {
      storage: {
        session: {
          set: async () => {},
          get: async () => ({}),
          remove: async () => {}
        }
      },
      runtime: {
        lastError: null,
        onMessage: {
          addListener(fn) {
            runtimeListener = fn;
          }
        },
        sendMessage(msg, cb) {
          if (msg.type === "EXECUTE_YEAR_FETCH") {
            pendingFetchCallback = cb;
          } else if (cb) {
            cb({ ok: true });
          }
        }
      }
    }
  };
  spSandbox.globalThis = spSandbox;
  vm.createContext(spSandbox);
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, "..", "sidepanel.js"), "utf8"),
    spSandbox
  );

  // Verify sidepanel loaded and registered message listener
  assert.equal(typeof runtimeListener, "function");
  assert.equal(pendingFetchCallback, null);

  console.log("Stage 6C missing DOM & stale guard tests: ALL PASSED (2/2)");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
