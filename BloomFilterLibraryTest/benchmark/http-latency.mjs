/**
 * Measures sequential HTTP round-trip time to GET /bloom/bench/ping (minimal handler in BloomIPC).
 *
 * Env:
 *   BENCH_HTTP_LATENCY_N     — requests after warmup (default 10000)
 *   BENCH_HTTP_WARMUP        — warmup requests (default 100)
 *   BENCH_SKIP_BUILD           same as db-vs-library (1 = skip cmake/npm)
 *   BENCH_OUTPUT_PATH        optional JSON output path
 */

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ensureBuilds,
  processBaseUrl,
  startProcess,
} from "./lib/bloom-process.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..", "..");
const benchmarkCacheDir = path.join(repoRoot, "BloomFilterLibraryTest/.cache");
const benchmarkResultDir = path.join(benchmarkCacheDir, "bench-results");

const SKIP_BUILD = process.env.BENCH_SKIP_BUILD === "1";
const OUTPUT_PATH_OVERRIDE = process.env.BENCH_OUTPUT_PATH ?? "";
const REQUEST_COUNT = Number.parseInt(
  process.env.BENCH_HTTP_LATENCY_N ?? "10000",
  10,
);
const WARMUP_COUNT = Number.parseInt(process.env.BENCH_HTTP_WARMUP ?? "100", 10);

const quantile = (sorted, q) => {
  if (sorted.length === 0) {
    return 0;
  }
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) {
    return sorted[lo];
  }
  return sorted[lo] + (pos - lo) * (sorted[hi] - sorted[lo]);
};

const writeBenchmarkOutput = (result) => {
  mkdirSync(benchmarkResultDir, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const defaultPath = path.join(
    benchmarkResultDir,
    `http-latency-${timestamp}.json`,
  );
  const outputPath =
    OUTPUT_PATH_OVERRIDE.trim().length > 0 ? OUTPUT_PATH_OVERRIDE : defaultPath;
  const latestPath = path.join(benchmarkResultDir, "http-latency-latest.json");

  writeFileSync(outputPath, `${JSON.stringify(result, null, 2)}\n`, "utf8");
  writeFileSync(latestPath, `${JSON.stringify(result, null, 2)}\n`, "utf8");
  return { outputPath, latestPath };
};

const main = async () => {
  if (!SKIP_BUILD) {
    console.log("Preparing bloom-ipc build ...");
    ensureBuilds();
  } else {
    console.log("Skipping build (BENCH_SKIP_BUILD=1) ...");
  }

  const processHandle = await startProcess();
  const url = `${processHandle.baseUrl}/bloom/bench/ping`;

  try {
    for (let i = 0; i < WARMUP_COUNT; i += 1) {
      const r = await fetch(url);
      if (!r.ok) {
        throw new Error(`GET ${url} -> ${r.status} (expected 200 after rebuild)`);
      }
      await r.text();
    }

    const samplesMs = [];
    for (let i = 0; i < REQUEST_COUNT; i += 1) {
      const t0 = performance.now();
      const r = await fetch(url);
      const t1 = performance.now();
      if (!r.ok) {
        throw new Error(`GET ${url} -> ${r.status}`);
      }
      await r.text();
      samplesMs.push(t1 - t0);
    }

    samplesMs.sort((a, b) => a - b);
    const sum = samplesMs.reduce((a, b) => a + b, 0);
    const mean = sum / samplesMs.length;

    const result = {
      metadata: {
        createdAt: new Date().toISOString(),
        endpoint: "/bloom/bench/ping",
        baseUrl: processHandle.baseUrl,
        requestCount: REQUEST_COUNT,
        warmupCount: WARMUP_COUNT,
        processMode: processHandle.attachedToExistingProcess
          ? "reuse-existing"
          : "spawned",
        note: "Sequential RTT: fetch + full response body read; includes client stack + server logger overhead.",
      },
      latencyMs: {
        min: samplesMs[0],
        max: samplesMs[samplesMs.length - 1],
        mean,
        p50: quantile(samplesMs, 0.5),
        p95: quantile(samplesMs, 0.95),
        p99: quantile(samplesMs, 0.99),
      },
      throughput: {
        rps: REQUEST_COUNT / (sum / 1000),
      },
    };

    const files = writeBenchmarkOutput(result);
    console.log("\n=== HTTP ping benchmark (sequential) ===");
    console.log(`Requests: ${REQUEST_COUNT} (warmup ${WARMUP_COUNT})`);
    console.log(
      `Latency ms — min: ${result.latencyMs.min.toFixed(3)}  mean: ${mean.toFixed(3)}  max: ${result.latencyMs.max.toFixed(3)}`,
    );
    console.log(
      `         p50: ${result.latencyMs.p50.toFixed(3)}  p95: ${result.latencyMs.p95.toFixed(3)}  p99: ${result.latencyMs.p99.toFixed(3)}`,
    );
    console.log(`Approx req/s (mean): ${result.throughput.rps.toFixed(2)}`);
    console.log(`\nJSON: ${files.outputPath}`);
    console.log(`Primary snapshot: ${files.latestPath}`);
  } finally {
    await processHandle.stop();
  }
};

main().catch((error) => {
  console.error(error instanceof Error ? error.stack : error);
  process.exit(1);
});
