import { test } from "node:test";
import assert from "node:assert/strict";
import { pingStatistics } from "../metrics.js";
import { doctorReport, normalizeHistory, measurementText, HISTORY_LIMIT } from "../network-doctor.js";

test("legacy results and partial failures appear in a chronological report", () => {
  const history = [
    { time: 1000, dl: 80, ul: 10, ping: 20, jitter: 2 },
    { time: 2000, status: "failed", stage: "upload", ping: 30, dl: 12 },
  ];
  const normalized = normalizeHistory(history);
  assert.equal(normalized[0].status, "failed");
  assert.equal(normalized[1].status, "complete");
  const report = doctorReport(history);
  assert.match(report, /1 completed, 1 failed/);
  assert.match(report, /Test failed during upload — Download 12.0 Mbps \/ Latency 30 ms/);
  assert.match(report, /Packet loss was not measured/);
  assert.match(report, /gaps were not monitored/);
  assert.match(report, /cannot determine whether a problem is local/);
  assert.ok(report.indexOf("Test failed") < report.indexOf("Completed —"));
});

test("history rejects invalid records and limits the most recent entries", () => {
  const entries = Array.from({ length: 60 }, (_, time) => ({ time, dl: 1, ul: 2, ping: 3 }));
  entries.push({ time: 100, status: "failed", stage: "<script>" }, { time: 101, dl: "1", ul: 2, ping: 3 });
  const result = normalizeHistory(entries);
  assert.equal(result.length, HISTORY_LIMIT);
  assert.equal(result[0].time, 59);
  assert.equal(result.at(-1).time, 10);
  assert.deepEqual(normalizeHistory(null), []);
  assert.equal(doctorReport([]), "");
});

test("unavailable jitter is not reported as zero", () => {
  assert.equal(pingStatistics([12]).jitter, null);
  assert.doesNotMatch(measurementText({ ping: 12, jitter: null }), /Jitter/);
  assert.match(measurementText({ ping: 12, jitter: 0 }), /Jitter 0.0 ms/);
  assert.equal(measurementText({}), "No measurements completed");
});

test("even ping and jitter samples average the two middle values", () => {
  assert.equal(pingStatistics([10, 10, 10, 10, 49, 51, 51, 51, 51, 51]).ping, 50);
  assert.deepEqual(pingStatistics([10, 20, 40]), { ping: 20, jitter: 15 });
  assert.deepEqual(pingStatistics([30, 10, 20]), { ping: 20, jitter: 15 });
});
