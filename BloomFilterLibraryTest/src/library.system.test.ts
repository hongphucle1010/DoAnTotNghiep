import { BloomDriverError } from "../../BloomFilterDriver/src/errors";
import { BloomFilterDriver } from "../../BloomFilterDriver/src/BloomFilterDriver";
import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import {
  createNamespace,
  ensureBloomIpcBuilt,
  startBloomIpc,
} from "./processHarness";

describe("Bloom library system tests (Driver + Process)", () => {
  let driver: BloomFilterDriver;
  let stopProcess: () => Promise<void>;

  beforeAll(async () => {
    ensureBloomIpcBuilt();

    const processHandle = await startBloomIpc();
    stopProcess = processHandle.stop;
    driver = new BloomFilterDriver({
      baseUrl: processHandle.baseUrl,
      timeoutMs: 300,
    });
  });

  afterAll(async () => {
    if (stopProcess) {
      await stopProcess();
    }
  });

  it("supports bloom membership lifecycle through library API", async () => {
    const bfName = createNamespace("library-bloom");
    const value = `value-${Date.now()}`;

    await expect(driver.mightContain({ bfName, data: value })).resolves.toBe(
      false,
    );
    await expect(driver.add({ bfName, data: value })).resolves.toBeUndefined();
    await expect(driver.mightContain({ bfName, data: value })).resolves.toBe(
      true,
    );

    // Process default filter type is Standard Bloom Filter, so remove does not guarantee false afterwards.
    await expect(
      driver.remove({ bfName, data: value }),
    ).resolves.toBeUndefined();
    await expect(driver.mightContain({ bfName, data: value })).resolves.toEqual(
      expect.any(Boolean),
    );
  });

  it("supports range add + point query + range query through library API", async () => {
    const bfName = createNamespace("library-range");
    const keyPrefix = `k-${Date.now()}`;

    await driver.addRange({ bfName, key: `${keyPrefix}-a`, ptr: 101 });
    await driver.addRange({ bfName, key: `${keyPrefix}-b`, ptr: 202 });
    await driver.addRange({ bfName, key: `${keyPrefix}-c`, ptr: 303 });

    const pointResult = await driver.pointQuery({
      bfName,
      key: `${keyPrefix}-b`,
    });
    expect(pointResult).toContain(202);

    const rangeResult = await driver.rangeQuery({
      bfName,
      from: `${keyPrefix}-a`,
      to: `${keyPrefix}-c`,
    });
    expect(rangeResult).toEqual(expect.arrayContaining([101, 202, 303]));
  });

  it("isolates data by bfName namespace", async () => {
    const key = `shared-key-${Date.now()}`;
    const bfA = createNamespace("namespace-a");
    const bfB = createNamespace("namespace-b");

    await driver.addRange({ bfName: bfA, key, ptr: 11 });
    await driver.addRange({ bfName: bfB, key, ptr: 22 });

    const resultA = await driver.pointQuery({ bfName: bfA, key });
    const resultB = await driver.pointQuery({ bfName: bfB, key });

    expect(resultA).toContain(11);
    expect(resultB).toContain(22);
    expect(resultA).not.toContain(22);
    expect(resultB).not.toContain(11);
  });

  it("surfaces process HTTP errors as BloomDriverError", async () => {
    const invalidProcessPayload = {
      bfName: "",
      data: "x",
    };

    // Bypass type guard via unknown to verify boundary behavior from public method.
    await expect(
      driver.add(
        invalidProcessPayload as unknown as { bfName: string; data: string },
      ),
    ).rejects.toMatchObject({
      name: "BloomDriverError",
    });
  });

  it("returns BloomDriverError on unreachable process", async () => {
    const unreachableDriver = new BloomFilterDriver({
      baseUrl: "http://127.0.0.1:65534",
      timeoutMs: 1000,
    });

    await expect(
      unreachableDriver.mightContain({
        bfName: createNamespace("unreachable"),
        data: "x",
      }),
    ).rejects.toBeInstanceOf(BloomDriverError);
  });
});
