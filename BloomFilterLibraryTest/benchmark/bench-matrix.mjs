import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const dbBenchScript = path.join(projectRoot, "benchmark", "db-vs-library.mjs");
const resultDir = path.join(projectRoot, ".cache", "bench-results");

const parseList = (value, parser) =>
  value
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map(parser);

const NS = parseList(process.env.BENCH_MATRIX_NS ?? "1000,5000,10000", (value) =>
  Number.parseInt(value, 10),
);
const PS = parseList(process.env.BENCH_MATRIX_PS ?? "0.001,0.01,0.05", (value) =>
  Number.parseFloat(value),
);
const QUERY_COUNT = Number.parseInt(process.env.BENCH_Q ?? "300", 10);
const CONCURRENCY = Number.parseInt(process.env.BENCH_CONCURRENCY ?? "1", 10);
const HEAVY_DB_QUERY_MS = Number.parseInt(process.env.BENCH_DB_PENALTY_MS ?? "50", 10);
const MATRIX_DATASET_SIZE = process.env.BENCH_MATRIX_DATASET_SIZE
  ? Number.parseInt(process.env.BENCH_MATRIX_DATASET_SIZE, 10)
  : null;
const MATRIX_MAX_DATASET_SIZE = Number.parseInt(
  process.env.BENCH_MATRIX_MAX_DATASET_SIZE ?? "0",
  10,
);

const resolveDatasetSize = (configuredN) => {
  if (MATRIX_DATASET_SIZE && MATRIX_DATASET_SIZE > 0) {
    return MATRIX_DATASET_SIZE;
  }
  if (MATRIX_MAX_DATASET_SIZE > 0) {
    return Math.min(configuredN, MATRIX_MAX_DATASET_SIZE);
  }
  return configuredN;
};

const runCase = ({ n, p, skipBuild }) => {
  const datasetSize = resolveDatasetSize(n);
  const outputPath = path.join(resultDir, `matrix-N${n}-P${p}.json`);
  const env = {
    ...process.env,
    BENCH_N: `${datasetSize}`,
    BENCH_EXPECTED_VALUES: `${n}`,
    BENCH_BLOOM_P: `${p}`,
    BENCH_Q: `${QUERY_COUNT}`,
    BENCH_CONCURRENCY: `${CONCURRENCY}`,
    BENCH_DB_PENALTY_MS: `${HEAVY_DB_QUERY_MS}`,
    BENCH_OUTPUT_PATH: outputPath,
    BENCH_SKIP_BUILD: skipBuild ? "1" : "0",
  };

  console.log(
    `\n[Matrix] Running configuredN=${n}, datasetSize=${datasetSize}, p=${p} ...`,
  );
  const result = spawnSync("node", [dbBenchScript], {
    cwd: projectRoot,
    env,
    encoding: "utf8",
  });

  if (result.status !== 0) {
    throw new Error(
      `Benchmark case failed (N=${n}, p=${p})\n${result.stdout}\n${result.stderr}`,
    );
  }

  const parsed = JSON.parse(readFileSync(outputPath, "utf8"));
  return {
    n,
    datasetSize,
    p,
    outputPath,
    indicators: parsed.indicators,
    correctness: parsed.correctness,
  };
};

const toSummary = (results) => {
  const rows = results.map((result) => ({
    N: result.n,
    datasetSize: result.datasetSize,
    p: result.p,
    falsePositiveRatePct: Number(result.indicators.falsePositiveRate.toFixed(4)),
    dbQueryReductionPct: Number(result.indicators.dbQueryReduction.toFixed(4)),
    heavyDbSpeedupX: Number(result.indicators.speedupNegativeHeavy.toFixed(4)),
    negativeFound: result.correctness.negativeFound,
    positiveFoundViaRangeLH: `${result.correctness.positiveFoundViaRangeLH}/${result.correctness.positiveExpectedCount}`,
    outputPath: result.outputPath,
  }));

  return {
    createdAt: new Date().toISOString(),
    parameters: {
      ns: NS,
      ps: PS,
      matrixDatasetSize: MATRIX_DATASET_SIZE,
      matrixMaxDatasetSize: MATRIX_MAX_DATASET_SIZE,
      queryCount: QUERY_COUNT,
      concurrency: CONCURRENCY,
      heavyDbPenaltyMs: HEAVY_DB_QUERY_MS,
    },
    rows,
  };
};

const printSummary = (summary) => {
  console.log("\n=== Matrix Summary (N x p) ===");
  console.log(
    "N\tdatasetSize\tp\tFPR(%)\tDBReduction(%)\tHeavyDBSpeedup(x)\tCorrectness",
  );
  for (const row of summary.rows) {
    console.log(
      `${row.N}\t${row.datasetSize}\t${row.p}\t${row.falsePositiveRatePct}\t${row.dbQueryReductionPct}\t${row.heavyDbSpeedupX}\t${row.positiveFoundViaRangeLH}`,
    );
  }
};

const main = () => {
  mkdirSync(resultDir, { recursive: true });
  const results = [];

  let first = true;
  for (const n of NS) {
    for (const p of PS) {
      results.push(runCase({ n, p, skipBuild: !first }));
      first = false;
    }
  }

  const summary = toSummary(results);
  const summaryPath = path.join(resultDir, "matrix-summary.json");
  writeFileSync(summaryPath, `${JSON.stringify(summary, null, 2)}\n`, "utf8");
  printSummary(summary);
  console.log(`\nMatrix summary JSON: ${summaryPath}`);
};

try {
  main();
} catch (error) {
  console.error("\nMatrix benchmark failed:");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
