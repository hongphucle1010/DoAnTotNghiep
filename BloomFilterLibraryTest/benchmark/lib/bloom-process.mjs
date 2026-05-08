import { spawn } from "node:child_process";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..", "..", "..");
export const processDir = path.join(repoRoot, "BloomFilterProcess");
export const processBuildDir = path.resolve(
  repoRoot,
  "BloomFilterLibraryTest/.cache/bloom-process-build",
);
export const processBinary = path.join(processBuildDir, "bloom-ipc");
export const processBaseUrl = "http://127.0.0.1:8080";
const driverDir = path.join(repoRoot, "BloomFilterDriver");

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const runCommand = (command, args, cwd) => {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      GIT_CONFIG_COUNT: "1",
      GIT_CONFIG_KEY_0: "safe.directory",
      GIT_CONFIG_VALUE_0: "*",
    },
  });

  if (result.status !== 0) {
    const output = [result.stdout, result.stderr].filter(Boolean).join("\n");
    throw new Error(`Failed command: ${command} ${args.join(" ")}\n${output}`);
  }
};

export const isServerReady = async () => {
  try {
    const response = await fetch(`${processBaseUrl}/bloom/might-contain`, {
      method: "GET",
    });
    return response.status === 400;
  } catch {
    return false;
  }
};

export const ensureBuilds = () => {
  runCommand("npm", ["install"], driverDir);
  runCommand(
    "node",
    ["-e", "require('node:fs').rmSync('dist',{recursive:true,force:true})"],
    driverDir,
  );
  runCommand("npx", ["tsc", "-p", "tsconfig.json"], driverDir);
  runCommand("cmake", ["-S", processDir, "-B", processBuildDir], processDir);
  runCommand(
    "cmake",
    ["--build", processBuildDir, "--target", "bloom-ipc"],
    processDir,
  );
};

export const startProcess = async () => {
  if (await isServerReady()) {
    return {
      baseUrl: processBaseUrl,
      stop: async () => {},
      attachedToExistingProcess: true,
    };
  }

  const logs = [];
  const child = spawn(processBinary, [], { cwd: processDir });
  child.stdout.on("data", (chunk) => logs.push(chunk.toString("utf8")));
  child.stderr.on("data", (chunk) => logs.push(chunk.toString("utf8")));

  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(
        `bloom-ipc exited early with code ${child.exitCode}\n${logs.join("")}`,
      );
    }

    if (await isServerReady()) {
      return {
        baseUrl: processBaseUrl,
        attachedToExistingProcess: false,
        stop: async () =>
          new Promise((resolve, reject) => {
            if (child.exitCode !== null) {
              resolve();
              return;
            }
            child.once("exit", () => resolve());
            child.once("error", (error) => reject(error));
            child.kill("SIGTERM");
          }),
      };
    }

    await wait(200);
  }

  child.kill("SIGTERM");
  throw new Error(`Timed out waiting for bloom-ipc startup\n${logs.join("")}`);
};
