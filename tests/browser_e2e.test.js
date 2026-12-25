const assert = require("node:assert");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawn } = require("node:child_process");

const ROOT_DIR = path.resolve(__dirname, "..");
const SCREENSHOT_DIR = path.join(__dirname, "screenshots");
const BROWSER_PATH =
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
let HTTP_PORT = 0;
const CDP_PORT = 9241;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function startStaticServer() {
  const mimeTypes = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".md": "text/markdown; charset=utf-8"
  };

  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
    const relPath = urlPath === "/" ? "tests/mock-bhoomi.html" : urlPath.replace(/^\/+/, "");
    const filePath = path.resolve(ROOT_DIR, relPath);
    if (!filePath.startsWith(ROOT_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { "Content-Type": mimeTypes[ext] || "text/plain" });
    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      HTTP_PORT = server.address().port;
      resolve(server);
    });
  });
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.eventHandlers = new Map();
    this.ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) {
          reject(new Error(msg.error.message));
        } else {
          resolve(msg.result);
        }
      } else if (msg.method && this.eventHandlers.has(msg.method)) {
        for (const fn of this.eventHandlers.get(msg.method)) {
          fn(msg.params);
        }
      }
    });
  }

  async connect() {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, fn) {
    if (!this.eventHandlers.has(method)) {
      this.eventHandlers.set(method, []);
    }
    this.eventHandlers.get(method).push(fn);
  }

  async eval(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true
    });
    if (res.exceptionDetails) {
      throw new Error(
        "Eval exception: " + JSON.stringify(res.exceptionDetails)
      );
    }
    return res.result ? res.result.value : undefined;
  }

  close() {
    try {
      this.ws.close();
    } catch {}
  }
}

async function waitForCondition(fn, description, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const val = await fn();
    if (val) return val;
    await sleep(60);
  }
  throw new Error("Timed out waiting for: " + description);
}

async function selectSidepanelOption(sp, selectId, index) {
  await sp.eval(`(() => {
    const el = document.getElementById(${JSON.stringify(selectId)});
    el.selectedIndex = ${index};
    el.dispatchEvent(new Event("change", { bubbles: true }));
  })()`);
}

async function getSidepanelState(sp) {
  return sp.eval(`(() => ({
    badge: document.getElementById("connection-badge").textContent.trim(),
    connMsg: document.getElementById("connection-message").textContent.trim(),
    state: document.getElementById("session-state-badge").textContent.trim(),
    stateDetail: document.getElementById("session-status-text").textContent.trim(),
    currentYear: document.getElementById("current-year-value").textContent.trim(),
    yearPos: document.getElementById("year-position").textContent.trim(),
    fetched: document.getElementById("fetched-progress").textContent.trim(),
    processed: document.getElementById("processed-progress").textContent.trim(),
    noRecords: document.getElementById("no-records-count").textContent.trim(),
    failed: document.getElementById("failed-count").textContent.trim(),
    unresolved: document.getElementById("unresolved-count").textContent.trim(),
    yearsSummary: document.getElementById("available-years-summary").textContent.trim(),
    completionHidden: document.getElementById("completion-summary").hidden,
    completionText: document.getElementById("completion-summary-text").textContent.trim(),
    distCount: document.getElementById("input-district").options.length,
    distDisabled: document.getElementById("input-district").disabled,
    talukDisabled: document.getElementById("input-taluk").disabled,
    hobliDisabled: document.getElementById("input-hobli").disabled,
    villageDisabled: document.getElementById("input-village").disabled,
    surnocDisabled: document.getElementById("input-surnoc").disabled,
    hissaDisabled: document.getElementById("input-hissa").disabled,
    periodDisabled: document.getElementById("input-period").disabled,
    loadBtnDisabled: document.getElementById("load-options-btn").disabled,
    startBtnDisabled: document.getElementById("start-session-btn").disabled,
    prevBtnDisabled: document.getElementById("prev-year-btn").disabled,
    nextBtnDisabled: document.getElementById("next-year-btn").disabled,
    retryBtnDisabled: document.getElementById("retry-btn").disabled,
    finishBtnDisabled: document.getElementById("finish-session-btn").disabled,
    surveyVal: document.getElementById("input-survey-no").value
  }))()`);
}

async function getMockPageState(page) {
  return page.eval(`(() => {
    const t = document.getElementById("ctl00_MainContent_grdOldOwnerDetails");
    const visible = t && window.getComputedStyle(t).display !== "none";
    const rows = t ? t.querySelectorAll("tr").length : 0;
    return {
      status: document.getElementById("mock-status").textContent.trim(),
      resultMsg: document.getElementById("result-message").textContent.trim(),
      tableVisible: Boolean(visible),
      tableRows: rows,
      surveyVal: document.getElementById("ctl00_MainContent_txtOSurveyNo").value,
      distIdx: document.getElementById("ctl00_MainContent_ddlODist").selectedIndex,
      yearIdx: document.getElementById("ctl00_MainContent_ddlOYear").selectedIndex
    };
  })()`);
}

async function configurePropertyInSidepanel(sp, cfg) {
  await waitForCondition(async () => {
    const s = await getSidepanelState(sp);
    return !s.distDisabled && s.distCount > 1;
  }, "District enabled");

  await selectSidepanelOption(sp, "input-district", cfg.districtIdx);
  await waitForCondition(async () => !(await getSidepanelState(sp)).talukDisabled, "Taluk enabled");

  await selectSidepanelOption(sp, "input-taluk", cfg.talukIdx);
  await waitForCondition(async () => !(await getSidepanelState(sp)).hobliDisabled, "Hobli enabled");

  await selectSidepanelOption(sp, "input-hobli", cfg.hobliIdx);
  await waitForCondition(async () => !(await getSidepanelState(sp)).villageDisabled, "Village enabled");

  await selectSidepanelOption(sp, "input-village", cfg.villageIdx);
  await waitForCondition(async () => {
    await sp.eval(`(() => {
      const inp = document.getElementById("input-survey-no");
      inp.value = ${JSON.stringify(cfg.surveyNo)};
      inp.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    return !(await getSidepanelState(sp)).loadBtnDisabled;
  }, "Load Property Options enabled");

  await sp.eval(`document.getElementById("load-options-btn").click()`);
  await waitForCondition(async () => !(await getSidepanelState(sp)).surnocDisabled, "Surnoc enabled");

  await selectSidepanelOption(sp, "input-surnoc", cfg.surnocIdx);
  await waitForCondition(async () => !(await getSidepanelState(sp)).hissaDisabled, "Hissa enabled");

  await selectSidepanelOption(sp, "input-hissa", cfg.hissaIdx);
  await waitForCondition(async () => !(await getSidepanelState(sp)).periodDisabled, "Period enabled");

  await selectSidepanelOption(sp, "input-period", cfg.periodIdx);
  await waitForCondition(async () => !(await getSidepanelState(sp)).startBtnDisabled, "Start Session enabled");
}

async function saveScreenshot(cdp, filename) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(SCREENSHOT_DIR, filename), Buffer.from(data, "base64"));
}

async function run() {
  const server = await startStaticServer();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hil-e2e-"));
  const browserProc = spawn(
    BROWSER_PATH,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--no-first-run",
      "--no-default-browser-check",
      "--window-size=1280,900",
      "--remote-debugging-port=" + CDP_PORT,
      "--user-data-dir=" + tmpDir,
      "--load-extension=" + ROOT_DIR,
      "http://localhost:" + HTTP_PORT + "/tests/mock-bhoomi.html"
    ],
    { stdio: "ignore" }
  );

  const consoleErrors = [];
  let browserWs = null;
  let tab1Ws = null;
  let tab2Ws = null;
  let spWs = null;

  try {
    // Wait for CDP endpoint and locate the Human-in-Loop service worker
    let targets = null;
    let swTarget = null;
    await waitForCondition(async () => {
      try {
        const res = await fetch("http://127.0.0.1:" + CDP_PORT + "/json/list");
        targets = await res.json();
        const candidates = targets.filter(
          (t) =>
            t.type === "service_worker" &&
            t.url.endsWith("/background.js") &&
            !t.url.includes("admccjkmockfdflocgggjfgdacdodkdf")
        );
        for (const cand of candidates) {
          const probe = new CdpClient(cand.webSocketDebuggerUrl);
          await probe.connect();
          await probe.send("Runtime.enable");
          const name = await probe.eval(`chrome.runtime.getManifest().name`);
          probe.close();
          if (name === "Human-in-Loop") {
            swTarget = cand;
            return true;
          }
        }
        return false;
      } catch {
        return false;
      }
    }, "Human-in-Loop service worker loaded", 15000);

    const extId = new URL(swTarget.url).host;
    const tab1Target = targets.find(
      (t) => t.type === "page" && t.url.includes("mock-bhoomi.html")
    );
    assert(tab1Target, "mock-bhoomi.html tab must exist");

    const ver = await (await fetch("http://127.0.0.1:" + CDP_PORT + "/json/version")).json();
    browserWs = new CdpClient(ver.webSocketDebuggerUrl);
    await browserWs.connect();

    async function attachTab(targetId, label, enablePage = true) {
      const list = await (await fetch("http://127.0.0.1:" + CDP_PORT + "/json/list")).json();
      const t = list.find((x) => x.id === targetId);
      const client = new CdpClient(t.webSocketDebuggerUrl);
      await client.connect();
      await client.send("Runtime.enable");
      if (enablePage) {
        await client.send("Page.enable");
      }
      client.on("Runtime.consoleAPICalled", (p) => {
        if (p.type === "error") {
          consoleErrors.push(label + " console.error: " + JSON.stringify(p.args));
        }
      });
      client.on("Runtime.exceptionThrown", (p) => {
        consoleErrors.push(label + " exception: " + JSON.stringify(p.exceptionDetails));
      });
      return client;
    }

    tab1Ws = await attachTab(tab1Target.id, "tab1");
    const swWs = await attachTab(swTarget.id, "service_worker", false);

    async function openSidepanelWindow() {
      await swWs.eval(`chrome.windows.create({ url: "sidepanel.html", type: "popup", width: 420, height: 860, focused: false })`);
      const target = await waitForCondition(async () => {
        const list = await (await fetch("http://127.0.0.1:" + CDP_PORT + "/json/list")).json();
        return list.find((t) => t.type === "page" && t.url.endsWith("/sidepanel.html"));
      }, "sidepanel.html target");
      return { targetId: target.id, client: await attachTab(target.id, "sidepanel") };
    }

    let spInfo = await openSidepanelWindow();
    spWs = spInfo.client;

    let dialogBehavior = { accept: true, seen: [] };
    spWs.on("Page.javascriptDialogOpening", async (params) => {
      dialogBehavior.seen.push(params.message);
      await spWs.send("Page.handleJavaScriptDialog", {
        accept: dialogBehavior.accept
      });
    });

    async function activateMockTab(targetId) {
      await browserWs.send("Target.activateTarget", { targetId });
      await swWs.eval(`(async () => {
        const tabs = await chrome.tabs.query({ url: "http://localhost/*" });
        const target = tabs.find(t => t.active) || tabs[0];
        if (target) {
          await chrome.windows.update(target.windowId, { focused: true });
        }
      })()`);
    }

    await activateMockTab(tab1Target.id);
    await waitForCondition(async () => spWs.eval(`Boolean(document.getElementById("refresh-btn"))`), "Sidepanel DOM ready");
    await spWs.eval(`document.getElementById("refresh-btn").click()`);

    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.badge === "Mock Fixture" && !s.distDisabled;
    }, "Sidepanel connected to Mock Fixture");

    // --- TEST 1: Full E2E Regression (Survey 232) ---
    await configurePropertyInSidepanel(spWs, {
      districtIdx: 3, // KODAGU
      talukIdx: 3,    // PONNAMPETE
      hobliIdx: 3,    // PONNAMPETE
      villageIdx: 3,  // HATURU
      surveyNo: "232",
      surnocIdx: 1,   // *
      hissaIdx: 1,    // 24
      periodIdx: 1    // 1-78943
    });

    let st = await getSidepanelState(spWs);
    assert.equal(st.yearsSummary, "5 years (2000-2001 to 2025-2026)");

    await spWs.eval(`document.getElementById("start-session-btn").click()`);
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Awaiting Human Review" && s.currentYear === "2000-2001";
    }, "2000-2001 Awaiting Human Review");

    // Indefinite human review check (wait 250ms, must not auto-advance)
    await sleep(250);
    st = await getSidepanelState(spWs);
    assert.equal(st.currentYear, "2000-2001");
    assert.equal(st.yearPos, "1 of 5");
    assert.equal(st.fetched, "1 of 5");

    // Year 2: 2001-2002 (identical consecutive table)
    await spWs.eval(`document.getElementById("next-year-btn").click()`);
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Awaiting Human Review" && s.currentYear === "2001-2002";
    }, "2001-2002 Awaiting Human Review");

    // Year 3: 2022-2023 (delayed 320ms)
    await spWs.eval(`document.getElementById("next-year-btn").click()`);
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Awaiting Human Review" && s.currentYear === "2022-2023";
    }, "2022-2023 Awaiting Human Review");

    // Year 4: 2024-2025 (No Records Available)
    await spWs.eval(`document.getElementById("next-year-btn").click()`);
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "No Records Available" && s.currentYear === "2024-2025";
    }, "2024-2025 No Records Available");
    st = await getSidepanelState(spWs);
    assert.equal(st.fetched, "3 of 5");
    assert.equal(st.processed, "4 of 5");
    assert.equal(st.noRecords, "No records: 1");

    // Year 5: 2025-2026 (final year)
    await spWs.eval(`document.getElementById("next-year-btn").click()`);
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Awaiting Human Review" && s.currentYear === "2025-2026";
    }, "2025-2026 Awaiting Human Review");
    st = await getSidepanelState(spWs);
    assert.equal(st.fetched, "4 of 5");
    assert.equal(st.processed, "5 of 5");
    assert.equal(st.noRecords, "No records: 1");
    assert.equal(st.unresolved, "Unresolved: 0");
    assert.equal(st.nextBtnDisabled, true);
    assert.equal(st.finishBtnDisabled, false);
    await saveScreenshot(spWs, "01_e2e_survey232_final_year.png");

    // --- TEST 6A: Finish Session ---
    await spWs.eval(`document.getElementById("finish-session-btn").click()`);
    await waitForCondition(async () => (await getSidepanelState(spWs)).state === "Completed", "Completed state");
    st = await getSidepanelState(spWs);
    assert.equal(st.completionHidden, false);
    assert.equal(st.completionText, "Total: 5 | Records fetched: 4 | No records: 1 | Unresolved: 0");
    const mock232Final = await getMockPageState(tab1Ws);
    assert.equal(mock232Final.tableVisible, true);
    await saveScreenshot(spWs, "02_session_completed.png");
    console.log("PASS Test 1 & 6A: Full E2E (Survey 232) + Finish Session");

    // --- TEST 2: Transient Failure + Retry + Previous Year (Survey 45) ---
    await spWs.eval(`document.getElementById("new-property-btn").click()`);
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Idle" && !s.distDisabled;
    }, "New Property reset after Completed");

    await configurePropertyInSidepanel(spWs, {
      districtIdx: 3, // KODAGU
      talukIdx: 3,    // PONNAMPETE
      hobliIdx: 3,    // PONNAMPETE
      villageIdx: 3,  // HATURU
      surveyNo: "45",
      surnocIdx: 1,   // *
      hissaIdx: 1,    // 1
      periodIdx: 1    // 41-100
    });
    await spWs.eval(`document.getElementById("start-session-btn").click()`);
    await waitForCondition(async () => (await getSidepanelState(spWs)).state === "Error", "Transient error on 2018-2019");
    st = await getSidepanelState(spWs);
    assert.equal(st.retryBtnDisabled, false);
    assert.equal(st.failed, "Failed: 1");
    await saveScreenshot(spWs, "03_transient_failure_retry_enabled.png");

    await spWs.eval(`document.getElementById("retry-btn").click()`);
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Awaiting Human Review" && s.currentYear === "2018-2019";
    }, "Retry succeeded on 2018-2019");
    st = await getSidepanelState(spWs);
    assert.equal(st.fetched, "1 of 2");
    assert.equal(st.failed, "Failed: 0");

    await spWs.eval(`document.getElementById("next-year-btn").click()`);
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Awaiting Human Review" && s.currentYear === "2019-2020";
    }, "2019-2020 fetched");
    assert.equal((await getSidepanelState(spWs)).fetched, "2 of 2");

    await spWs.eval(`document.getElementById("prev-year-btn").click()`);
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Awaiting Human Review" && s.currentYear === "2018-2019";
    }, "Previous Year back to 2018-2019");
    st = await getSidepanelState(spWs);
    assert.equal(st.fetched, "2 of 2");
    assert.equal(st.prevBtnDisabled, true);

    // --- TEST 6B: New Property Confirmation Cancel & Accept ---
    dialogBehavior.accept = false;
    await spWs.eval(`document.getElementById("new-property-btn").click()`);
    await waitForCondition(() => dialogBehavior.seen.length >= 1, "Confirm dialog shown");
    assert.equal((await getSidepanelState(spWs)).currentYear, "2018-2019"); // Session preserved

    dialogBehavior.accept = true;
    await spWs.eval(`document.getElementById("new-property-btn").click()`);
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Idle" && s.surveyVal === "" && !s.distDisabled;
    }, "New Property reset accepted");

    // Permanent failure (Survey 101)
    await configurePropertyInSidepanel(spWs, {
      districtIdx: 3, talukIdx: 3, hobliIdx: 3, villageIdx: 3,
      surveyNo: "101", surnocIdx: 1, hissaIdx: 1, periodIdx: 1
    });
    await spWs.eval(`document.getElementById("start-session-btn").click()`);
    await waitForCondition(async () => (await getSidepanelState(spWs)).state === "Error", "Permanent failure 1");
    await spWs.eval(`document.getElementById("retry-btn").click()`);
    await waitForCondition(async () => (await getSidepanelState(spWs)).state === "Error", "Permanent failure 2");
    assert.equal((await getSidepanelState(spWs)).fetched, "0 of 1");
    await spWs.eval(`document.getElementById("new-property-btn").click()`);
    await waitForCondition(async () => (await getSidepanelState(spWs)).state === "Idle", "Reset after Survey 101");
    console.log("PASS Test 2 & 6B: Retry, Previous Year, Permanent Failure, New Property Confirm");

    // --- TEST 3: Session Recovery ---
    // 3a. Refresh during property configuration
    await selectSidepanelOption(spWs, "input-district", 1); // BAGALKOTE
    await waitForCondition(async () => !(await getSidepanelState(spWs)).talukDisabled, "Taluk enabled before refresh");
    await tab1Ws.send("Page.reload");
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.talukDisabled && !s.distDisabled;
    }, "Config reset on page reload");

    // 3b. Refresh during active session (BAGALKOTE / 12)
    await configurePropertyInSidepanel(spWs, {
      districtIdx: 1, talukIdx: 1, hobliIdx: 1, villageIdx: 1,
      surveyNo: "12", surnocIdx: 1, hissaIdx: 1, periodIdx: 1
    });
    await spWs.eval(`document.getElementById("start-session-btn").click()`);
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Awaiting Human Review" && s.currentYear === "2024-2025";
    }, "BAGALKOTE 2024-2025 fetched");

    await tab1Ws.send("Page.reload");
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Error" && s.stateDetail.includes("Page state changed");
    }, "Active session invalidated on page reload");

    // 3c. Close and reopen sidepanel restores valid session without re-fetching
    await configurePropertyInSidepanel(spWs, {
      districtIdx: 1, talukIdx: 1, hobliIdx: 1, villageIdx: 1,
      surveyNo: "12", surnocIdx: 1, hissaIdx: 1, periodIdx: 1
    });
    await spWs.eval(`document.getElementById("start-session-btn").click()`);
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Awaiting Human Review" && s.currentYear === "2024-2025";
    }, "BAGALKOTE session active before sidepanel close");

    spWs.close();
    await browserWs.send("Target.closeTarget", { targetId: spInfo.targetId });
    spInfo = await openSidepanelWindow();
    spWs = spInfo.client;
    spWs.on("Page.javascriptDialogOpening", async () => {
      await spWs.send("Page.handleJavaScriptDialog", { accept: true });
    });
    await activateMockTab(tab1Target.id);
    await waitForCondition(async () => spWs.eval(`Boolean(document.getElementById("refresh-btn"))`), "Sidepanel DOM ready");
    await spWs.eval(`document.getElementById("refresh-btn").click()`);

    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Awaiting Human Review" && s.currentYear === "2024-2025" && s.fetched === "1 of 2";
    }, "Session restored after sidepanel reopen");
    await saveScreenshot(spWs, "04_session_restored.png");

    // 3d. Navigate away and return
    await tab1Ws.send("Page.navigate", { url: "http://localhost:" + HTTP_PORT + "/README.md" });
    await waitForCondition(async () => (await getSidepanelState(spWs)).state === "Disconnected", "Disconnected on unsupported URL");
    await tab1Ws.send("Page.navigate", { url: "http://localhost:" + HTTP_PORT + "/tests/mock-bhoomi.html" });
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.badge === "Mock Fixture" && s.state === "Error";
    }, "Reconnected and invalidated wiped session after navigation back");
    console.log("PASS Test 3: Session Recovery (reload, reopen, navigate away)");

    // --- TEST 4: Cross-Tab Isolation & Tab Closure Cleanup ---
    await configurePropertyInSidepanel(spWs, {
      districtIdx: 1, talukIdx: 1, hobliIdx: 1, villageIdx: 1,
      surveyNo: "12", surnocIdx: 1, hissaIdx: 1, periodIdx: 1
    });
    await spWs.eval(`document.getElementById("start-session-btn").click()`);
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Awaiting Human Review" && s.currentYear === "2024-2025";
    }, "Tab 1 session active");

    const tab2Created = await browserWs.send("Target.createTarget", {
      url: "http://localhost:" + HTTP_PORT + "/tests/mock-bhoomi.html"
    });
    tab2Ws = await attachTab(tab2Created.targetId, "tab2");
    await browserWs.send("Target.activateTarget", { targetId: tab2Created.targetId });
    await waitForCondition(async () => (await getSidepanelState(spWs)).state === "Idle", "Tab 2 idle");

    await configurePropertyInSidepanel(spWs, {
      districtIdx: 4, // RAMANAGARA (value 29)
      talukIdx: 5,    // RAMANAGARA (value 99)
      hobliIdx: 2,    // BIDADI (value 21)
      villageIdx: 2,  // ABBANAKUPPE (value 11)
      surveyNo: "10",
      surnocIdx: 1,   // * (value 1)
      hissaIdx: 1,    // 1 (value 301)
      periodIdx: 1    // 51-100
    });
    await spWs.eval(`document.getElementById("start-session-btn").click()`);
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Awaiting Human Review" && s.currentYear === "2020-2021";
    }, "Tab 2 session active (2020-2021)");

    // Switch back to Tab 1 -> verify Tab 1 still has 2024-2025
    await browserWs.send("Target.activateTarget", { targetId: tab1Target.id });
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Awaiting Human Review" && s.currentYear === "2024-2025";
    }, "Tab 1 isolated session preserved");

    // Reset Tab 1, verify Tab 2 unaffected
    await spWs.eval(`document.getElementById("new-property-btn").click()`);
    await waitForCondition(async () => (await getSidepanelState(spWs)).state === "Idle", "Tab 1 reset");

    await browserWs.send("Target.activateTarget", { targetId: tab2Created.targetId });
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Awaiting Human Review" && s.currentYear === "2020-2021";
    }, "Tab 2 unaffected by Tab 1 reset");

    // --- TEST 5: Rapid Clicks, Manual Webpage Modification & Interrupted Fetch ---
    // Rapid double-click on Next Year should advance only once (2020-2021 -> 2025-2026)
    await spWs.eval(`(() => {
      const b = document.getElementById("next-year-btn");
      b.click();
      b.click();
    })()`);
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Awaiting Human Review" && s.currentYear === "2025-2026";
    }, "Rapid double-click advanced only once");

    // Manual webpage Survey Number modification during active session must be rejected
    await tab2Ws.eval(`document.getElementById("ctl00_MainContent_txtOSurveyNo").value = "999"`);
    await spWs.eval(`document.getElementById("prev-year-btn").click()`);
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Error" && s.stateDetail.includes("does not match");
    }, "Manual webpage modification rejected");
    assert.equal((await getSidepanelState(spWs)).fetched, "2 of 2");

    // Interrupted in-flight fetch (reload tab1 during 320ms 2022-2023 fetch)
    await activateMockTab(tab1Target.id);
    await configurePropertyInSidepanel(spWs, {
      districtIdx: 3, talukIdx: 3, hobliIdx: 3, villageIdx: 3,
      surveyNo: "232", surnocIdx: 1, hissaIdx: 1, periodIdx: 1
    });
    await spWs.eval(`document.getElementById("start-session-btn").click()`);
    await waitForCondition(async () => (await getSidepanelState(spWs)).currentYear === "2000-2001" && (await getSidepanelState(spWs)).state === "Awaiting Human Review", "2000-2001 ready");
    await spWs.eval(`document.getElementById("next-year-btn").click()`);
    await waitForCondition(async () => (await getSidepanelState(spWs)).currentYear === "2001-2002" && (await getSidepanelState(spWs)).state === "Awaiting Human Review", "2001-2002 ready");
    await spWs.eval(`document.getElementById("next-year-btn").click()`);
    await sleep(60); // Reload mid-flight during 320ms 2022-2023 fetch
    await tab1Ws.send("Page.reload");
    await waitForCondition(async () => {
      const s = await getSidepanelState(spWs);
      return s.state === "Error" && s.stateDetail.includes("Page state changed");
    }, "Interrupted mid-fetch reload recovered cleanly");
    await activateMockTab(tab2Created.targetId);

    // Close Tab 2 and verify chrome.storage.session cleanup
    const storageBeforeClose = await spWs.eval(`chrome.storage.session.get(null)`);
    const sessionKeysBefore = Object.keys(storageBeforeClose).filter((k) => k.startsWith("tabSession_"));
    assert.equal(sessionKeysBefore.length, 1);

    tab2Ws.close();
    await browserWs.send("Target.closeTarget", { targetId: tab2Created.targetId });
    await browserWs.send("Target.activateTarget", { targetId: tab1Target.id });
    await sleep(300);

    const storageAfterClose = await spWs.eval(`chrome.storage.session.get(null)`);
    const sessionKeysAfter = Object.keys(storageAfterClose).filter((k) => k.startsWith("tabSession_"));
    assert.equal(sessionKeysAfter.length, 0);

    // --- TEST 7: Security & Storage Privacy Audit ---
    const serializedStorage = JSON.stringify(storageAfterClose);
    assert(!serializedStorage.includes("Sample Owner"), "No landowner names in storage");
    assert(!serializedStorage.includes("Khata"), "No Khata data in storage");
    assert.equal(consoleErrors.length, 0, "Unexpected console errors: " + consoleErrors.join("; "));

    console.log("PASS Test 4, 5 & 7: Cross-Tab Isolation, Tab Cleanup, Rapid Clicks, Security Audit");
    console.log("ALL BROWSER E2E TESTS PASSED!");
  } finally {
    if (spWs) spWs.close();
    if (tab2Ws) tab2Ws.close();
    if (tab1Ws) tab1Ws.close();
    if (browserWs) browserWs.close();
    browserProc.kill();
    server.close();
    await sleep(500);
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {}
  }
}

run().catch((err) => {
  console.error("E2E FAILED:", err);
  process.exit(1);
});
