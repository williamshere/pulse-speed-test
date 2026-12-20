import { test } from "node:test";
import assert from "node:assert/strict";

class Element {
  constructor() {
    this.style = {};
    this.classList = { add() {}, remove() {} };
    this.listeners = {};
    this.children = [];
    this.textContent = "";
    this.disabled = false;
  }
  addEventListener(type, handler) { this.listeners[type] = handler; }
  click() { return this.listeners.click?.(); }
  replaceChildren(...children) { this.children = children; }
  append(...children) { this.children.push(...children); }
}

test("manual tests record partial failures and successes, share and clear history", async () => {
  const elements = new Map();
  const element = selector => {
    if (!elements.has(selector)) elements.set(selector, new Element());
    return elements.get(selector);
  };
  const storage = new Map([["pulse-speed-config-v1", JSON.stringify({
    dlDuration: 0.005, dlParallel: 1, ulDuration: 0.005, ulParallel: 1,
  })]]);
  let copied = "";
  let failUpload = true;
  let failWrite = false;
  let emptyDownload = false;
  let downloadHeader = "100";
  globalThis.document = {
    querySelector: element,
    createElement: () => new Element(),
    addEventListener() {},
  };
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => {
      if (failWrite) throw new Error("Storage unavailable");
      storage.set(key, value);
    },
    removeItem: key => storage.delete(key),
  };
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: {
    clipboard: { writeText: async text => { copied = text; } },
  } });
  globalThis.fetch = async (url, options = {}) => {
    await new Promise(resolve => setTimeout(resolve, 2));
    if (options.signal?.aborted) throw new DOMException("Aborted", "AbortError");
    if (url.endsWith("/meta")) return { json: async () => ({}) };
    const failed = url.endsWith("/__up") && failUpload;
    if (url.includes("/__down?bytes=") && !url.endsWith("bytes=0")) {
      return {
        ok: true, status: 200,
        headers: { get: () => emptyDownload ? null : downloadHeader },
        arrayBuffer: async () => new ArrayBuffer(emptyDownload ? 0 : 100),
      };
    }
    return {
      ok: !failed, status: failed ? 503 : 200,
      headers: { get: () => "100" },
      arrayBuffer: async () => new ArrayBuffer(100),
    };
  };
  try {
    await import("../app.js?ui-test");
    await element("#startBtn").click();
    let history = JSON.parse(storage.get("pulse-speed-history-v1"));
    assert.equal(history[0].status, "failed");
    assert.equal(history[0].stage, "upload");
    assert.equal(typeof history[0].dl, "number");
    assert.equal(typeof history[0].ping, "number");
    failUpload = false;
    await element("#startBtn").click();
    history = JSON.parse(storage.get("pulse-speed-history-v1"));
    assert.equal(history.length, 2);
    assert.equal(history[0].status, "complete");
    assert.notEqual(element("#dDuration").textContent, "—");
    assert.notEqual(element("#dData").textContent, "—");
    assert.notEqual(element("#dTime").textContent, "—");
    assert.match(element("#doctorSummary").textContent, /1 completed, 1 failed/);
    await import("../app.js?ui-reload");
    assert.match(element("#doctorSummary").textContent, /1 completed, 1 failed/);
    await element("#copyReportBtn").click();
    assert.match(copied, /Test failed during upload/);
    failWrite = true;
    failUpload = true;
    await element("#startBtn").click();
    assert.match(element("#storageFeedback").textContent, /could not be saved/i);
    assert.match(element("#doctorSummary").textContent, /1 completed, 2 failed/);
    assert.equal(element("#dDuration").textContent, "—");
    assert.equal(element("#dData").textContent, "—");
    assert.equal(element("#dTime").textContent, "—");
    assert.equal(JSON.parse(storage.get("pulse-speed-history-v1")).length, 2);
    element("#clearHistoryBtn").click();
    assert.equal(storage.has("pulse-speed-history-v1"), false);
    assert.equal(element("#copyReportBtn").disabled, true);
    emptyDownload = true;
    failUpload = false;
    failWrite = false;
    await element("#startBtn").click();
    history = JSON.parse(storage.get("pulse-speed-history-v1"));
    assert.equal(history[0].status, "failed");
    assert.equal(history[0].stage, "download");
    assert.equal(history[0].dl, undefined);
    assert.equal(element("#copyBtn").disabled, true);
    emptyDownload = false;
    downloadHeader = "9000000";
    await element("#startBtn").click();
    history = JSON.parse(storage.get("pulse-speed-history-v1"));
    assert.equal(history[0].status, "complete");
    assert.ok(history[0].dl < 10, "counts received bytes, not the misleading Content-Length");
  } finally {
    delete globalThis.document;
    delete globalThis.localStorage;
    delete globalThis.navigator;
  }
});
