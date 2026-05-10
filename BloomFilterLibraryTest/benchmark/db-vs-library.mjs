import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { ensureBuilds, startProcess, wait } from "./lib/bloom-process.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..", "..");
const driverDistPath = path.join(
  repoRoot,
  "BloomFilterDriver",
  "dist",
  "BloomFilterDriver.js",
);
const benchmarkResultDir = path.join(
  repoRoot,
  "BloomFilterLibraryTest/.cache/bench-results",
);

// Keep only essential knobs so the benchmark remains readable.
const DATASET_SIZE = Number.parseInt(process.env.BENCH_N ?? "1000000", 10);
const QUERY_COUNT = Number.parseInt(process.env.BENCH_Q ?? `${DATASET_SIZE}`, 10);
const DRIVER_TIMEOUT_MS = Number.parseInt(
  process.env.BENCH_DRIVER_TIMEOUT_MS ?? "120000",
  10,
);
const SKIP_BUILD = process.env.BENCH_SKIP_BUILD === "1";
const OUTPUT_PATH_OVERRIDE = process.env.BENCH_OUTPUT_PATH ?? "";
const SIM_DB_LATENCY_MS = Number.parseInt(process.env.BENCH_SIM_DB_LATENCY_MS ?? "0", 10);

const PG_IMAGE = "postgres:16-alpine";
const PG_USER = "bench";
const PG_PASSWORD = "bench";
const PG_DB = "bench";
const PG_CONTAINER_NAME = `bench-postgres-${Date.now()}`;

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
    throw new Error("Cannot parse Docker port from empty output");
  }
  const match = first.match(/:(\d+)\s*$/);
  if (!match) {
    throw new Error(`Cannot parse Docker published port: ${JSON.stringify(stdout)}`);
  }
  return Number.parseInt(match[1], 10);
};

const startPostgresContainer = () => {
  runCommandAllowFailure("docker", ["rm", "-f", PG_CONTAINER_NAME], repoRoot);

  const run = spawnSync(
    "docker",
    [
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
      "-p",
      "0:5432",
      PG_IMAGE,
    ],
    {
      cwd: repoRoot,
      encoding: "utf8",
      env: {
        ...process.env,
        GIT_CONFIG_COUNT: "1",
        GIT_CONFIG_KEY_0: "safe.directory",
        GIT_CONFIG_VALUE_0: "*",
      },
    },
  );
  if (run.status !== 0) {
    throw new Error(`docker run (PostgreSQL) failed:\n${run.stderr ?? run.stdout}`);
  }

  const portOut = spawnSync("docker", ["port", PG_CONTAINER_NAME, "5432"], {
    cwd: repoRoot,
    encoding: "utf8",
    env: {
      ...process.env,
      GIT_CONFIG_COUNT: "1",
      GIT_CONFIG_KEY_0: "safe.directory",
      GIT_CONFIG_VALUE_0: "*",
    },
  });
  if (portOut.status !== 0) {
    throw new Error(`docker port failed:\n${portOut.stderr ?? portOut.stdout}`);
  }

  const hostPort = parseDockerPublishedPort(portOut.stdout ?? "");
  console.log(`PostgreSQL: 127.0.0.1:${hostPort} -> container :5432`);

  return {
    host: "127.0.0.1",
    port: hostPort,
    user: PG_USER,
    password: PG_PASSWORD,
    database: PG_DB,
    stop: () => runCommandAllowFailure("docker", ["rm", "-f", PG_CONTAINER_NAME], repoRoot),
  };
};

const measure = async (fn) => {
  const startedNs = process.hrtime.bigint();
  const result = await fn();
  const elapsedMs = Number(process.hrtime.bigint() - startedNs) / 1e6;
  return { elapsedMs, result };
};

const simDbLatency = async () => {
  if (Number.isFinite(SIM_DB_LATENCY_MS) && SIM_DB_LATENCY_MS > 0) {
    await wait(SIM_DB_LATENCY_MS);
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
  `${name.padEnd(36)} ${elapsedMs.toFixed(2).padStart(10)} ms  ${qps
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

const logStep = (current, total, label) => {
  const reportEvery = Math.max(1, Math.floor(total / 10));
  if (current === total || current % reportEvery === 0) {
    console.log(`${label}: ${current.toLocaleString()}/${total.toLocaleString()}`);
  }
};

const main = async () => {
  if (!SKIP_BUILD) {
    console.log("Preparing builds and runtime ...");
    ensureBuilds();
  } else {
    console.log("Skipping build (BENCH_SKIP_BUILD=1) ...");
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
    console.log("Waiting for PostgreSQL ...");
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
        break;
      } catch {
        try {
          await probe.end();
        } catch {
          // Ignore close errors.
        }
        if (i === 179) {
          throw new Error("PostgreSQL is not ready in time");
        }
        await wait(1000);
      }
    }

    console.log(`Seeding PostgreSQL with ${DATASET_SIZE.toLocaleString()} rows ...`);
    await client.query("DROP TABLE IF EXISTS records");
    await client.query(
      "CREATE TABLE records (id BIGINT PRIMARY KEY, k TEXT NOT NULL, payload TEXT NOT NULL)",
    );
    await client.query(
      `
      INSERT INTO records(id, k, payload)
      SELECT gs, 'k-' || lpad(gs::text, 10, '0'), 'payload-' || gs::text
      FROM generate_series(1, $1::bigint) AS gs
      `,
      [DATASET_SIZE],
    );
    await client.query("CREATE INDEX idx_records_k ON records(k)");

    console.log(
      `Running benchmark with N=${DATASET_SIZE.toLocaleString()}, Q=${QUERY_COUNT.toLocaleString()} ...`,
    );
    if (SIM_DB_LATENCY_MS > 0) {
      console.log(`Simulated DB latency: +${SIM_DB_LATENCY_MS} ms per SQL query`);
    }

    await driver.createBloom({ bfName, expectedValues: DATASET_SIZE });
    await driver.benchLoadSequentialKeys({
      bfName,
      from: 1,
      to: DATASET_SIZE,
      keyWidth: 10,
    });

    const dbQuery = await measure(async () => {
      let found = 0;
      for (let i = 0; i < QUERY_COUNT; i += 1) {
        const { key } = buildQueryKey(i);
        const row = await client.query("SELECT id FROM records WHERE k = $1 LIMIT 1", [key]);
        await simDbLatency();
        if (row.rowCount && row.rowCount > 0) {
          found += 1;
        }
        logStep(i + 1, QUERY_COUNT, "DB-only");
      }
      return { found };
    });

    const assistedQuery = await measure(async () => {
      let found = 0;
      let dbFallbacks = 0;
      let negativeFallbacks = 0;
      for (let i = 0; i < QUERY_COUNT; i += 1) {
        const { key, isNegative } = buildQueryKey(i);
        const maybe = await driver.mightContain({ bfName, data: key });
        if (maybe) {
          dbFallbacks += 1;
          if (isNegative) {
            negativeFallbacks += 1;
          }
          const row = await client.query("SELECT id FROM records WHERE k = $1 LIMIT 1", [key]);
          await simDbLatency();
          if (row.rowCount && row.rowCount > 0) {
            found += 1;
          }
        }
        logStep(i + 1, QUERY_COUNT, "Bloom-assisted");
      }
      return { found, dbFallbacks, negativeFallbacks };
    });

    const negativeCount = Math.floor(QUERY_COUNT / 2);
    const speedupQuery = dbQuery.elapsedMs / assistedQuery.elapsedMs;
    const dbQueryReduction =
      ((QUERY_COUNT - assistedQuery.result.dbFallbacks) / QUERY_COUNT) * 100;
    const falsePositiveRate =
      negativeCount === 0
        ? 0
        : (assistedQuery.result.negativeFallbacks / negativeCount) * 100;

    console.log("\n=== Benchmark Results ===");
    console.log(
      summaryLine(
        "DB-only query workload",
        dbQuery.elapsedMs,
        QUERY_COUNT / (dbQuery.elapsedMs / 1000),
      ),
    );
    console.log(
      summaryLine(
        "Bloom-assisted query workload",
        assistedQuery.elapsedMs,
        QUERY_COUNT / (assistedQuery.elapsedMs / 1000),
      ),
    );
    console.log(`Speedup: ${speedupQuery.toFixed(2)}x`);
    console.log(`DB query reduction: ${dbQueryReduction.toFixed(2)}%`);
    console.log(`Observed false-positive rate (negative queries): ${falsePositiveRate.toFixed(2)}%`);

    const output = {
      metadata: {
        createdAt: new Date().toISOString(),
        datasetSize: DATASET_SIZE,
        queryCount: QUERY_COUNT,
        driverTimeoutMs: DRIVER_TIMEOUT_MS,
        simulatedDbLatencyMsPerQuery: SIM_DB_LATENCY_MS,
        postgresPort: postgresHandle.port,
        processMode: processHandle.attachedToExistingProcess
          ? "reuse-existing"
          : "spawned",
      },
      scenarios: {
        dbOnlyQuery: {
          elapsedMs: dbQuery.elapsedMs,
          qps: QUERY_COUNT / (dbQuery.elapsedMs / 1000),
          found: dbQuery.result.found,
          total: QUERY_COUNT,
        },
        assistedQuery: {
          elapsedMs: assistedQuery.elapsedMs,
          qps: QUERY_COUNT / (assistedQuery.elapsedMs / 1000),
          found: assistedQuery.result.found,
          total: QUERY_COUNT,
          dbFallbacks: assistedQuery.result.dbFallbacks,
          negativeFallbacks: assistedQuery.result.negativeFallbacks,
        },
      },
      indicators: {
        speedupQuery,
        dbQueryReduction,
        falsePositiveRate,
      },
    };

    const outputFiles = writeBenchmarkOutput(output);
    console.log(`JSON: ${outputFiles.outputPath}`);
    console.log(`Primary snapshot: ${outputFiles.latestPath}`);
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
