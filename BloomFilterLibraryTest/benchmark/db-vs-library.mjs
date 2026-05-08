import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

import { ensureBuilds, startProcess, wait } from "./lib/bloom-process.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..", "..");
const driverDir = path.join(repoRoot, "BloomFilterDriver");
const driverDistPath = path.join(driverDir, "dist", "BloomFilterDriver.js");
const benchmarkCacheDir = path.join(repoRoot, "BloomFilterLibraryTest/.cache");
const benchmarkResultDir = path.join(benchmarkCacheDir, "bench-results");

const DATASET_SIZE = Number.parseInt(process.env.BENCH_N ?? "1000000", 10);
const QUERY_COUNT = Number.parseInt(process.env.BENCH_Q ?? `${DATASET_SIZE}`, 10);
const CONCURRENCY = Number.parseInt(process.env.BENCH_CONCURRENCY ?? "8", 10);
const LOAD_CONCURRENCY = Number.parseInt(
  process.env.BENCH_LOAD_CONCURRENCY ?? `${CONCURRENCY}`,
  10,
);
const DRIVER_TIMEOUT_MS = Number.parseInt(
  process.env.BENCH_DRIVER_TIMEOUT_MS ?? "120000",
  10,
);
const EXPECTED_VALUES = Number.parseInt(
  process.env.BENCH_EXPECTED_VALUES ?? `${DATASET_SIZE}`,
  10,
);
const BLOOM_P = process.env.BENCH_BLOOM_P
  ? Number.parseFloat(process.env.BENCH_BLOOM_P)
  : null;
const OUTPUT_PATH_OVERRIDE = process.env.BENCH_OUTPUT_PATH ?? "";
const SKIP_BUILD = process.env.BENCH_SKIP_BUILD === "1";
/** Set to "1" to load Bloom via one HTTP add per key (very slow for large N). */
const BENCH_HTTP_BLOOM_LOAD = process.env.BENCH_HTTP_BLOOM_LOAD === "1";
const BENCH_BENCH_KEY_WIDTH = Number.parseInt(
  process.env.BENCH_BENCH_KEY_WIDTH ?? "10",
  10,
);
const BENCH_MODE = process.env.BENCH_MODE ?? "query-only";
const PG_IMAGE = process.env.BENCH_PG_IMAGE ?? "postgres:16-alpine";
const PG_USER = process.env.BENCH_PG_USER ?? "bench";
const PG_PASSWORD = process.env.BENCH_PG_PASSWORD ?? "bench";
const PG_DB = process.env.BENCH_PG_DB ?? "bench";
/**
 * When unset, empty, `0`, or `auto`, Docker picks a free host port (recommended).
 * Set `BENCH_PG_PORT=55432` (etc.) to pin a port; if bind fails, we fall back to ephemeral.
 */
const PG_PORT_ENV = process.env.BENCH_PG_PORT;
const PG_CONTAINER_NAME =
  process.env.BENCH_PG_CONTAINER ?? `bench-postgres-${Date.now()}`;
const PROGRESS_ENABLED = process.env.BENCH_PROGRESS !== "0";
const PROGRESS_TICK_MS = Number.parseInt(
  process.env.BENCH_PROGRESS_TICK_MS ?? "500",
  10,
);

/**
 * Model slow/remote hops on top of real work:
 * - Case “query DB”: delay after each `SELECT`.
 * - Case “Bloom then DB if maybe”: delay after each `mightContain`, and again after each `SELECT` when falling back.
 * `BENCH_SIM_NETWORK_LATENCY_MS` applies to DB only if `BENCH_SIM_DB_LATENCY_MS` is unset (convenience for “remote DB”).
 */
const parseNonNegativeMs = (value) => {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const SIM_DB_LATENCY_MS =
  parseNonNegativeMs(process.env.BENCH_SIM_DB_LATENCY_MS) ??
  parseNonNegativeMs(process.env.BENCH_SIM_NETWORK_LATENCY_MS) ??
  0;
const SIM_BLOOM_LATENCY_MS =
  parseNonNegativeMs(process.env.BENCH_SIM_BLOOM_LATENCY_MS) ?? 0;

const simDbLatency = async () => {
  if (SIM_DB_LATENCY_MS > 0) {
    await wait(SIM_DB_LATENCY_MS);
  }
};

const simBloomLatency = async () => {
  if (SIM_BLOOM_LATENCY_MS > 0) {
    await wait(SIM_BLOOM_LATENCY_MS);
  }
};

const resolveProgressInterval = (total) => {
  const env = Number.parseInt(process.env.BENCH_PROGRESS_INTERVAL ?? "", 10);
  if (Number.isFinite(env) && env > 0) {
    return env;
  }
  return Math.max(1, Math.floor(total / 100));
};

const formatProgressBar = (ratio, width = 28) => {
  const clamped = Math.min(1, Math.max(0, ratio));
  const filled = Math.round(clamped * width);
  const bar = "█".repeat(filled) + "░".repeat(width - filled);
  return `[${bar}]`;
};

/** Max width used to clear the line; long ETAs need more space than 100 chars. */
const PROGRESS_LINE_WIDTH = Number.parseInt(
  process.env.BENCH_PROGRESS_LINE_WIDTH ?? "140",
  10,
);

const writeProgressLine = (text) => {
  const max = Math.max(80, PROGRESS_LINE_WIDTH);
  const truncated =
    text.length > max ? `${text.slice(0, Math.max(0, max - 3))}...` : text;
  process.stdout.write(`\r${truncated.padEnd(max)}`);
};

const clearProgressLine = () => {
  const max = Math.max(80, PROGRESS_LINE_WIDTH);
  process.stdout.write(`\r${" ".repeat(max)}\r`);
};

/** Human-readable ETA from seconds (conservative rounding for long runs). */
const formatEtaLeft = (seconds) => {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "…";
  }
  if (seconds < 45) {
    return `~${Math.max(1, Math.ceil(seconds))}s`;
  }
  const minutes = seconds / 60;
  if (minutes < 120) {
    return `~${minutes.toFixed(1)} min`;
  }
  const hours = minutes / 60;
  return `~${hours.toFixed(1)} h`;
};

const withElapsedIndicator = async (label, promise) => {
  if (!PROGRESS_ENABLED) {
    return promise;
  }
  const started = Date.now();
  const timer = setInterval(() => {
    const s = ((Date.now() - started) / 1000).toFixed(0);
    writeProgressLine(`${label} … ${s}s elapsed (still running)`);
  }, PROGRESS_TICK_MS);
  writeProgressLine(`${label} … starting`);
  try {
    return await promise;
  } finally {
    clearInterval(timer);
    clearProgressLine();
  }
};

/**
 * @param {string} label
 * @param {number} current
 * @param {number} total
 * @param {number | null} [startedAtMs] — pass `Date.now()` at phase start for ETA + rate
 */
const reportThroughputProgress = (label, current, total, startedAtMs = null) => {
  if (!PROGRESS_ENABLED || total <= 0) {
    return;
  }
  const ratio = current / total;
  const pct = (ratio * 100).toFixed(1);
  const bar = formatProgressBar(ratio);
  const base = `${label} ${bar} ${current.toLocaleString()}/${total.toLocaleString()} (${pct}%)`;
  if (startedAtMs == null || current < 1) {
    writeProgressLine(base);
    return;
  }
  const elapsedSec = (Date.now() - startedAtMs) / 1000;
  if (elapsedSec < 0.2) {
    writeProgressLine(`${base} | calibrating…`);
    return;
  }
  const rate = current / elapsedSec;
  const remaining = total - current;
  const etaSec = remaining > 0 && rate > 0 ? remaining / rate : 0;
  const elapsedStr =
    elapsedSec >= 3600
      ? `${(elapsedSec / 3600).toFixed(2)}h`
      : elapsedSec >= 120
        ? `${(elapsedSec / 60).toFixed(1)}m`
        : `${elapsedSec.toFixed(0)}s`;
  const rateStr = rate >= 1000 ? `${(rate / 1000).toFixed(2)}k/s` : `${rate.toFixed(1)}/s`;
  const etaStr = current >= total ? "done" : formatEtaLeft(etaSec);
  writeProgressLine(`${base} | ${elapsedStr} elapsed | ${rateStr} | ${etaStr} left`);
};

const runCommandAllowFailure = (command, args, cwd) => {
  spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      GIT_CONFIG_COUNT: "1",
      GIT_CONFIG_KEY_0: "safe.directory",
      GIT_CONFIG_VALUE_0: "*",
    },
  });
};

const parseDockerPublishedPort = (stdout) => {
  const first = stdout
    .trim()
    .split(/\r?\n/)
    .find((line) => line.length > 0);
  if (!first) {
    throw new Error(`Cannot parse Docker port from empty output`);
  }
  const m = first.match(/:(\d+)\s*$/);
  if (!m) {
    throw new Error(`Cannot parse Docker published port from: ${JSON.stringify(stdout)}`);
  }
  return Number.parseInt(m[1], 10);
};

const dockerSpawnEnv = () => ({
  ...process.env,
  GIT_CONFIG_COUNT: "1",
  GIT_CONFIG_KEY_0: "safe.directory",
  GIT_CONFIG_VALUE_0: "*",
});

const startPostgresContainer = () => {
  runCommandAllowFailure("docker", ["rm", "-f", PG_CONTAINER_NAME], repoRoot);

  const spawnDocker = (args) =>
    spawnSync("docker", args, {
      cwd: repoRoot,
      encoding: "utf8",
      env: dockerSpawnEnv(),
    });

  const runArgsBase = [
    "run",
    "-d",
    "--name",
    PG_CONTAINER_NAME,
    "-e",
    `POSTGRES_USER=${PG_USER}`,
    "-e",
    `POSTGRES_PASSWORD=${PG_PASSWORD}`,
    "-e",
    `POSTGRES_DB=${PG_DB}`,
  ];

  const inspectHostPort = () => {
    const portOut = spawnDocker(["port", PG_CONTAINER_NAME, "5432"]);
    if (portOut.status !== 0) {
      throw new Error(
        `docker port ${PG_CONTAINER_NAME} 5432 failed:\n${portOut.stderr ?? portOut.stdout}`,
      );
    }
    return parseDockerPublishedPort(portOut.stdout ?? "");
  };

  const envRaw = PG_PORT_ENV === undefined ? "" : String(PG_PORT_ENV).trim();
  const useEphemeral =
    envRaw === "" ||
    envRaw.toLowerCase() === "auto" ||
    envRaw === "0";

  let hostPort;

  if (useEphemeral) {
    const r = spawnDocker([...runArgsBase, "-p", "0:5432", PG_IMAGE]);
    if (r.status !== 0) {
      runCommandAllowFailure("docker", ["rm", "-f", PG_CONTAINER_NAME], repoRoot);
      throw new Error(`docker run (PostgreSQL) failed:\n${r.stderr ?? r.stdout}`);
    }
    hostPort = inspectHostPort();
    console.log(
      `PostgreSQL: 127.0.0.1:${hostPort} -> container :5432 (ephemeral; set BENCH_PG_PORT=<n> to pin).`,
    );
  } else {
    const fixed = Number.parseInt(envRaw, 10);
    if (!Number.isFinite(fixed) || fixed <= 0 || fixed > 65_535) {
      throw new Error(`Invalid BENCH_PG_PORT: ${PG_PORT_ENV}`);
    }
    const r = spawnDocker([...runArgsBase, "-p", `${fixed}:5432`, PG_IMAGE]);
    if (r.status !== 0) {
      const msg = `${r.stdout ?? ""}\n${r.stderr ?? ""}`;
      runCommandAllowFailure("docker", ["rm", "-f", PG_CONTAINER_NAME], repoRoot);
      const busy =
        /address already in use|port is already allocated|Bind for .* failed/i.test(msg);
      if (!busy) {
        throw new Error(`docker run (PostgreSQL) failed:${msg}`);
      }
      console.warn(
        `BENCH_PG_PORT=${fixed} is in use; using a free host port instead (stop the other container or set BENCH_PG_PORT=auto).`,
      );
      const r2 = spawnDocker([...runArgsBase, "-p", "0:5432", PG_IMAGE]);
      if (r2.status !== 0) {
        runCommandAllowFailure("docker", ["rm", "-f", PG_CONTAINER_NAME], repoRoot);
        throw new Error(
          `docker run (PostgreSQL, ephemeral) failed:\n${r2.stderr ?? r2.stdout}`,
        );
      }
      hostPort = inspectHostPort();
      console.log(
        `PostgreSQL: 127.0.0.1:${hostPort} -> container :5432 (fallback from busy port ${fixed}).`,
      );
    } else {
      hostPort = fixed;
      console.log(`PostgreSQL: 127.0.0.1:${hostPort} -> container :5432 (pinned).`);
    }
  }

  return {
    host: "127.0.0.1",
    port: hostPort,
    user: PG_USER,
    password: PG_PASSWORD,
    database: PG_DB,
    containerName: PG_CONTAINER_NAME,
    stop: () => {
      runCommandAllowFailure("docker", ["rm", "-f", PG_CONTAINER_NAME], repoRoot);
    },
  };
};

const measure = async (fn) => {
  const startedNs = process.hrtime.bigint();
  const result = await fn();
  const elapsedMs = Number(process.hrtime.bigint() - startedNs) / 1e6;
  return { elapsedMs, result };
};

const mapWithConcurrency = async (items, limit, mapper) => {
  const results = new Array(items.length);
  let index = 0;

  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const current = index++;
      if (current >= items.length) {
        break;
      }
      results[current] = await mapper(items[current], current);
    }
  });

  await Promise.all(workers);
  return results;
};

const forEachWithConcurrency = async (total, limit, mapper, progressLabel = null) => {
  let index = 0;
  let completed = 0;
  const reportEvery = progressLabel ? resolveProgressInterval(total) : 0;
  const startedAtMs =
    progressLabel && PROGRESS_ENABLED ? Date.now() : null;
  const workers = Array.from({ length: Math.min(limit, total) }, async () => {
    while (true) {
      const current = index;
      index += 1;
      if (current >= total) {
        return;
      }
      await mapper(current);
      completed += 1;
      if (
        progressLabel &&
        PROGRESS_ENABLED &&
        (completed === total || completed % reportEvery === 0)
      ) {
        reportThroughputProgress(progressLabel, completed, total, startedAtMs);
      }
    }
  });
  await Promise.all(workers);
  if (progressLabel && PROGRESS_ENABLED) {
    process.stdout.write("\n");
  }
};

const padKey = (n) => n.toString().padStart(10, "0");

const buildQueryKey = (index) => {
  if (index % 2 === 0) {
    const id = (index % DATASET_SIZE) + 1;
    return { key: `k-${padKey(id)}`, isNegative: false };
  }
  const missingId = DATASET_SIZE + index + 1;
  return { key: `k-${padKey(missingId)}`, isNegative: true };
};

const summaryLine = (name, elapsedMs, qps) =>
  `${name.padEnd(42)} ${elapsedMs.toFixed(2).padStart(10)} ms  ${qps
    .toFixed(2)
    .padStart(12)} q/s`;

const writeBenchmarkOutput = (result) => {
  mkdirSync(benchmarkResultDir, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const defaultPath = path.join(benchmarkResultDir, `bench-${timestamp}.json`);
  const outputPath = OUTPUT_PATH_OVERRIDE.trim().length > 0 ? OUTPUT_PATH_OVERRIDE : defaultPath;
  const latestPath = path.join(benchmarkResultDir, "db-vs-library-latest.json");

  writeFileSync(outputPath, `${JSON.stringify(result, null, 2)}\n`, "utf8");
  writeFileSync(latestPath, `${JSON.stringify(result, null, 2)}\n`, "utf8");

  return { outputPath, latestPath };
};

const main = async () => {
  if (!SKIP_BUILD) {
    console.log("Preparing builds and runtime ...");
    ensureBuilds();
  } else {
    console.log("Skipping build step (BENCH_SKIP_BUILD=1) ...");
  }

  const require = createRequire(import.meta.url);
  const { BloomFilterDriver } = require(driverDistPath);
  const { Client } = await import("pg");

  const processHandle = await startProcess();
  const postgresHandle = startPostgresContainer();
  let client = null;

  const bfName = `bench-${Date.now()}`;
  const driver = new BloomFilterDriver({
    baseUrl: processHandle.baseUrl,
    timeoutMs: DRIVER_TIMEOUT_MS,
  });

  try {
    console.log("Waiting for PostgreSQL to accept connections ...");
    for (let i = 0; i < 180; i += 1) {
      const probe = new Client({
        host: postgresHandle.host,
        port: postgresHandle.port,
        user: postgresHandle.user,
        password: postgresHandle.password,
        database: postgresHandle.database,
      });
      try {
        await probe.connect();
        await probe.end();
        client = new Client({
          host: postgresHandle.host,
          port: postgresHandle.port,
          user: postgresHandle.user,
          password: postgresHandle.password,
          database: postgresHandle.database,
        });
        await client.connect();
        if (PROGRESS_ENABLED && i > 0) {
          clearProgressLine();
        }
        break;
      } catch {
        try {
          await probe.end();
        } catch {
          // Ignore probe close errors.
        }
        if (PROGRESS_ENABLED) {
          writeProgressLine(
            `  PostgreSQL wait … ${i + 1}s elapsed (retry until 180s)`,
          );
        }
        if (i === 179) {
          if (PROGRESS_ENABLED) {
            clearProgressLine();
          }
          throw new Error("PostgreSQL is not ready in time");
        }
        await wait(1000);
      }
    }

    await client.query("DROP TABLE IF EXISTS records");
    await client.query(
      "CREATE TABLE records (id BIGINT PRIMARY KEY, k TEXT NOT NULL, payload TEXT NOT NULL)",
    );
    await client.query("CREATE INDEX idx_records_k ON records(k)");
    console.log(`Seeding PostgreSQL with ${DATASET_SIZE.toLocaleString()} rows ...`);
    await withElapsedIndicator(
      `  PostgreSQL seed (${DATASET_SIZE.toLocaleString()} rows)`,
      client.query(
        `
        INSERT INTO records(id, k, payload)
        SELECT gs, 'k-' || lpad(gs::text, 10, '0'), 'payload-' || gs::text
        FROM generate_series(1, $1::bigint) AS gs
        `,
        [DATASET_SIZE],
      ),
    );
    if (PROGRESS_ENABLED) {
      console.log(
        `  PostgreSQL seed done: ${DATASET_SIZE.toLocaleString()} rows inserted.`,
      );
    }

    console.log(
      `Running benchmark (${BENCH_MODE}) with PostgreSQL+Docker, N=${DATASET_SIZE}, Q=${QUERY_COUNT}, expectedValues=${EXPECTED_VALUES}, concurrency=${CONCURRENCY}, loadConcurrency=${LOAD_CONCURRENCY} ...`,
    );
    if (SIM_DB_LATENCY_MS > 0 || SIM_BLOOM_LATENCY_MS > 0) {
      console.log(
        `Simulated latency: +${SIM_DB_LATENCY_MS} ms per DB round-trip, +${SIM_BLOOM_LATENCY_MS} ms per Bloom mightContain (env: BENCH_SIM_DB_LATENCY_MS / BENCH_SIM_BLOOM_LATENCY_MS, or BENCH_SIM_NETWORK_LATENCY_MS for DB-only shorthand).`,
      );
    }
    await driver.configureBloom({
      bfName,
      expectedValues: EXPECTED_VALUES,
      falsePositiveProbability: BLOOM_P ?? undefined,
    });

    const bulkLoadTimeoutMs = Number.parseInt(
      process.env.BENCH_BULK_LOAD_TIMEOUT_MS ??
        String(Math.max(DRIVER_TIMEOUT_MS, 3_600_000)),
      10,
    );

    if (BENCH_HTTP_BLOOM_LOAD) {
      console.log(
        `Loading ${DATASET_SIZE.toLocaleString()} keys into Bloom (HTTP per-add, slow) ...`,
      );
      await forEachWithConcurrency(
        DATASET_SIZE,
        LOAD_CONCURRENCY,
        async (index) => {
          const id = index + 1;
          await driver.add({ bfName, data: `k-${padKey(id)}` });
        },
        "Bloom load",
      );
    } else {
      console.log(
        `Loading ${DATASET_SIZE.toLocaleString()} keys into Bloom via ` +
          `/bloom/bench/load-sequential-keys (single HTTP, timeout=${bulkLoadTimeoutMs}ms, keyWidth=${BENCH_BENCH_KEY_WIDTH}) ...`,
      );
      const bulkDriver = new BloomFilterDriver({
        baseUrl: processHandle.baseUrl,
        timeoutMs: bulkLoadTimeoutMs,
      });
      const bulkStarted = Date.now();
      await bulkDriver.benchLoadSequentialKeys({
        bfName,
        from: 1,
        to: DATASET_SIZE,
        keyWidth: BENCH_BENCH_KEY_WIDTH,
      });
      const bulkSec = (Date.now() - bulkStarted) / 1000;
      const bulkRate =
        bulkSec >= 0.0001 ? (DATASET_SIZE / bulkSec).toFixed(0) : "n/a";
      console.log(
        `Bloom bulk load finished in ${bulkSec.toFixed(2)}s (~${bulkRate} keys/s avg).`,
      );
    }

    const queryReportEvery = PROGRESS_ENABLED ? resolveProgressInterval(QUERY_COUNT) : QUERY_COUNT + 1;

    const dbQuery = await measure(async () => {
      const queryStartedAt = PROGRESS_ENABLED ? Date.now() : null;
      let found = 0;
      for (let i = 0; i < QUERY_COUNT; i += 1) {
        const { key } = buildQueryKey(i);
        const row = await client.query("SELECT id FROM records WHERE k = $1 LIMIT 1", [
          key,
        ]);
        await simDbLatency();
        if (row.rowCount && row.rowCount > 0) {
          found += 1;
        }
        const done = i + 1;
        if (
          PROGRESS_ENABLED &&
          (done === QUERY_COUNT || done % queryReportEvery === 0)
        ) {
          reportThroughputProgress("DB-only queries", done, QUERY_COUNT, queryStartedAt);
        }
      }
      if (PROGRESS_ENABLED) {
        process.stdout.write("\n");
      }
      return { found, total: QUERY_COUNT };
    });

    const assistedQuery = await measure(async () => {
      const queryStartedAt = PROGRESS_ENABLED ? Date.now() : null;
      if (PROGRESS_ENABLED) {
        reportThroughputProgress("Bloom-assisted queries", 0, QUERY_COUNT, queryStartedAt);
      }
      let found = 0;
      let dbFallbacks = 0;
      let negativeFallbacks = 0;
      for (let i = 0; i < QUERY_COUNT; i += 1) {
        const { key, isNegative } = buildQueryKey(i);
        const maybe = await driver.mightContain({ bfName, data: key });
        await simBloomLatency();
        if (maybe) {
          dbFallbacks += 1;
          if (isNegative) {
            negativeFallbacks += 1;
          }
          const row = await client.query("SELECT id FROM records WHERE k = $1 LIMIT 1", [
            key,
          ]);
          await simDbLatency();
          if (row.rowCount && row.rowCount > 0) {
            found += 1;
          }
        }
        const done = i + 1;
        if (
          PROGRESS_ENABLED &&
          (done === QUERY_COUNT || done % queryReportEvery === 0)
        ) {
          reportThroughputProgress(
            "Bloom-assisted queries",
            done,
            QUERY_COUNT,
            queryStartedAt,
          );
        }
      }
      if (PROGRESS_ENABLED) {
        process.stdout.write("\n");
      }
      return { found, total: QUERY_COUNT, dbFallbacks, negativeFallbacks };
    });

    const queryCount = QUERY_COUNT;
    const negativeCount = Math.floor(QUERY_COUNT / 2);
    const positiveCount = QUERY_COUNT - negativeCount;
    const speedupQuery = dbQuery.elapsedMs / assistedQuery.elapsedMs;
    const dbQueryReduction =
      ((queryCount - assistedQuery.result.dbFallbacks) / queryCount) * 100;
    const falsePositiveRate =
      negativeCount === 0
        ? 0
        : (assistedQuery.result.negativeFallbacks / negativeCount) * 100;

    console.log("\n=== Benchmark Results (Query-only, PostgreSQL) ===");
    if (SIM_DB_LATENCY_MS > 0 || SIM_BLOOM_LATENCY_MS > 0) {
      console.log(
        `Timings include simulated latency: +${SIM_DB_LATENCY_MS} ms per DB round-trip, +${SIM_BLOOM_LATENCY_MS} ms per Bloom mightContain.`,
      );
    }
    console.log(
      `N: ${DATASET_SIZE}, expectedValues: ${EXPECTED_VALUES}, queryCount: ${queryCount}`,
    );
    console.log(
      `Process mode: ${
        processHandle.attachedToExistingProcess ? "reuse-existing" : "spawned"
      }`,
    );
    console.log("");
    console.log(
      summaryLine(
        "DB-only query workload",
        dbQuery.elapsedMs,
        queryCount / (dbQuery.elapsedMs / 1000),
      ),
    );
    console.log(
      summaryLine(
        "Bloom-assisted query workload",
        assistedQuery.elapsedMs,
        queryCount / (assistedQuery.elapsedMs / 1000),
      ),
    );

    console.log("\n--- Key indicators ---");
    console.log(
      `Query speedup (DB-only / assisted): ${speedupQuery.toFixed(2)}x`,
    );
    console.log(
      `DB query reduction in query workload: ${dbQueryReduction.toFixed(2)}%`,
    );
    console.log(
      `Observed Bloom false-positive rate on negative queries: ${falsePositiveRate.toFixed(2)}%`,
    );
    console.log(
      `Correctness checks: query found ${assistedQuery.result.found}/${queryCount}`,
    );

    const benchmarkOutput = {
      metadata: {
        createdAt: new Date().toISOString(),
        datasetSize: DATASET_SIZE,
        expectedValues: EXPECTED_VALUES,
        falsePositiveProbability: BLOOM_P,
        queryCount: QUERY_COUNT,
        concurrency: CONCURRENCY,
        loadConcurrency: LOAD_CONCURRENCY,
        driverTimeoutMs: DRIVER_TIMEOUT_MS,
        bloomLoadMode: BENCH_HTTP_BLOOM_LOAD ? "http-per-add" : "bench-sequential-api",
        benchKeyWidth: BENCH_BENCH_KEY_WIDTH,
        bulkLoadTimeoutMs: BENCH_HTTP_BLOOM_LOAD ? null : bulkLoadTimeoutMs,
        benchmarkMode: BENCH_MODE,
        database: "postgresql",
        postgresPort: postgresHandle.port,
        processMode: processHandle.attachedToExistingProcess
          ? "reuse-existing"
          : "spawned",
        simulatedLatencyMsPerDbQuery: SIM_DB_LATENCY_MS,
        simulatedLatencyMsPerBloomRpc: SIM_BLOOM_LATENCY_MS,
      },
      scenarios: {
        dbOnlyQuery: {
          elapsedMs: dbQuery.elapsedMs,
          qps: queryCount / (dbQuery.elapsedMs / 1000),
          found: dbQuery.result.found,
          total: queryCount,
        },
        assistedQuery: {
          elapsedMs: assistedQuery.elapsedMs,
          qps: queryCount / (assistedQuery.elapsedMs / 1000),
          found: assistedQuery.result.found,
          total: queryCount,
          dbFallbacks: assistedQuery.result.dbFallbacks,
          negativeFallbacks: assistedQuery.result.negativeFallbacks,
        },
      },
      indicators: {
        speedupQuery,
        dbQueryReduction,
        falsePositiveRate,
      },
      correctness: {
        queryFound: assistedQuery.result.found,
        queryExpectedCount: queryCount,
        positiveQueryCount: positiveCount,
        negativeQueryCount: negativeCount,
      },
    };

    const outputFiles = writeBenchmarkOutput(benchmarkOutput);
    console.log("\n--- Output files ---");
    console.log(`Benchmark JSON: ${outputFiles.outputPath}`);
    console.log(`Primary snapshot JSON: ${outputFiles.latestPath}`);
  } finally {
    try {
      if (client) {
        await client.end();
      }
    } catch {
      // Ignore close errors during cleanup.
    }
    postgresHandle.stop();
    await processHandle.stop();
  }
};

main().catch((error) => {
  console.error("\nBenchmark failed:");
  console.error(error instanceof Error ? error.stack : error);
  process.exit(1);
});
