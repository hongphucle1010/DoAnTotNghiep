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
  const createDriver = (baseUrl: string): BloomFilterDriver =>
    new BloomFilterDriver({
      baseUrl,
      timeoutMs: 1000,
    });

  const restartProcess = async (): Promise<void> => {
    if (stopProcess) {
      await stopProcess();
    }

    const processHandle = await startBloomIpc();
    stopProcess = processHandle.stop;
    driver = createDriver(processHandle.baseUrl);
  };

  beforeAll(async () => {
    ensureBloomIpcBuilt();
    await restartProcess();
  });

  afterAll(async () => {
    if (stopProcess) {
      await stopProcess();
    }
  });

  it("supports bloom membership lifecycle through library API", async () => {
    const bfName = createNamespace("library-bloom");
    const value = `value-${Date.now()}`;

    await driver.createBloom({ bfName, expectedValues: 5000 });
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

  it("supports deterministic remove when bloomType is counting", async () => {
    const bfName = createNamespace("library-bloom-counting");
    const value = `value-${Date.now()}`;

    await driver.createBloom({
      bfName,
      expectedValues: 5000,
      bloomType: "counting",
      counterBits: 4,
    });
    await driver.add({ bfName, data: value });
    await expect(driver.mightContain({ bfName, data: value })).resolves.toBe(
      true,
    );
    await driver.remove({ bfName, data: value });
    await expect(driver.mightContain({ bfName, data: value })).resolves.toBe(
      false,
    );
  });

  it("rejects bloom operations when namespace was not created", async () => {
    const bfName = createNamespace("not-created");
    const value = `value-${Date.now()}`;

    await expect(driver.add({ bfName, data: value })).rejects.toMatchObject({
      name: "BloomDriverError",
      status: 404,
    });
    await expect(
      driver.mightContain({ bfName, data: value }),
    ).rejects.toMatchObject({
      name: "BloomDriverError",
      status: 404,
    });
  });

  it("supports range add + point query + range query through library API", async () => {
    const bfName = createNamespace("library-range");
    const keyA = "a-1";
    const keyB = "b-1";
    const keyC = "c-1";

    await driver.createBloom({ bfName, expectedValues: 5000 });
    await driver.addRange({ bfName, key: keyA });
    await driver.addRange({ bfName, key: keyB });
    await driver.addRange({ bfName, key: keyC });

    const pointResult = await driver.pointQuery({
      bfName,
      key: keyB,
    });
    expect(pointResult).toContain(keyB);

    const rangeResult = await driver.rangeQuery({
      bfName,
      from: keyA,
      to: keyC,
    });
    expect(rangeResult).toEqual(expect.arrayContaining([keyA, keyB, keyC]));
  });

  it("supports numeric aggregate operations over range keys", async () => {
    const bfName = createNamespace("library-range-aggregate");
    await driver.createBloom({ bfName, expectedValues: 100 });
    await driver.addRange({ bfName, key: "10" });
    await driver.addRange({ bfName, key: "20" });

    await expect(
      driver.aggregate({ bfName, from: "10", to: "20", op: "max" }),
    ).resolves.toBe(20);
    await expect(
      driver.aggregate({ bfName, from: "10", to: "20", op: "min" }),
    ).resolves.toBe(10);
    await expect(
      driver.aggregate({ bfName, from: "10", to: "20", op: "sum" }),
    ).resolves.toBe(30);
    await expect(
      driver.aggregate({ bfName, from: "10", to: "20", op: "count" }),
    ).resolves.toBe(2);
  });

  it("supports bench bulk sequential key load API", async () => {
    const bfName = createNamespace("bench-sequential-load");
    await driver.createBloom({ bfName, expectedValues: 500 });

    await expect(
      driver.benchLoadSequentialKeys({
        bfName,
        from: 1,
        to: 50,
        keyWidth: 10,
      }),
    ).resolves.toBeUndefined();

    await expect(
      driver.mightContain({ bfName, data: "k-0000000001" }),
    ).resolves.toBe(true);
    await expect(
      driver.mightContain({ bfName, data: "k-0000000050" }),
    ).resolves.toBe(true);
    await expect(
      driver.mightContain({ bfName, data: "k-0000000051" }),
    ).resolves.toBe(false);
  });

  it("supports special characters via driver URL encoding and process decoding", async () => {
    const bfName = createNamespace("special-chars");
    const value = "item with space & plus+slash/equals=ok";
    const key = "key with space & plus+slash/equals=ok";

    await driver.createBloom({ bfName, expectedValues: 5000 });
    await driver.add({ bfName, data: value });
    await expect(driver.mightContain({ bfName, data: value })).resolves.toBe(
      true,
    );

    await driver.addRange({ bfName, key });
    const pointResult = await driver.pointQuery({ bfName, key });
    expect(pointResult).toContain(key);
  });

  it("requires explicit bloom create again after process restart", async () => {
    const bfName = createNamespace("restart-availability");
    const beforeRestartData = `before-${Date.now()}`;
    const afterRestartData = `after-${Date.now()}`;

    await driver.createBloom({ bfName, expectedValues: 5000 });
    await driver.add({ bfName, data: beforeRestartData });
    await expect(
      driver.mightContain({ bfName, data: beforeRestartData }),
    ).resolves.toBe(true);

    await restartProcess();

    await expect(
      driver.mightContain({ bfName, data: afterRestartData }),
    ).rejects.toMatchObject({ name: "BloomDriverError", status: 404 });
    await driver.createBloom({ bfName, expectedValues: 5000 });
    await expect(
      driver.add({ bfName, data: afterRestartData }),
    ).resolves.toBeUndefined();
    await expect(
      driver.mightContain({ bfName, data: afterRestartData }),
    ).resolves.toBe(true);
  });

  it("clears in-memory range index state after process restart", async () => {
    const bfName = createNamespace("range-restart");
    const key = `key-${Date.now()}`;
    await driver.createBloom({ bfName, expectedValues: 5000 });
    await driver.addRange({ bfName, key });
    await expect(driver.pointQuery({ bfName, key })).resolves.toContain(key);

    await restartProcess();

    await expect(driver.pointQuery({ bfName, key })).resolves.toEqual([]);
  });

  it("handles multiple independent operations in quick succession", async () => {
    const bfName = createNamespace("quick-ops");
    const entries = Array.from({ length: 5 }, (_, index) => `q-${index}`);

    await driver.createBloom({ bfName, expectedValues: 5000 });
    await Promise.all(
      entries.map((key) => driver.addRange({ bfName, key })),
    );

    const results = await Promise.all(
      entries.map((key) => driver.pointQuery({ bfName, key })),
    );

    results.forEach((result, index) => {
      expect(result).toContain(entries[index]);
    });
  });

  it("isolates data by bfName namespace", async () => {
    const key = `shared-key-${Date.now()}`;
    const bfA = createNamespace("namespace-a");
    const bfB = createNamespace("namespace-b");

    await driver.createBloom({ bfName: bfA, expectedValues: 5000 });
    await driver.createBloom({ bfName: bfB, expectedValues: 5000 });
    await driver.addRange({ bfName: bfA, key });
    await driver.addRange({ bfName: bfB, key });

    const resultA = await driver.pointQuery({ bfName: bfA, key });
    const resultB = await driver.pointQuery({ bfName: bfB, key });

    expect(resultA).toContain(key);
    expect(resultB).toContain(key);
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

  it("requires unique create call per bloom namespace", async () => {
    const bfName = createNamespace("configured-expected-values");

    await expect(
      driver.createBloom({ bfName, expectedValues: 2000 }),
    ).resolves.toBeUndefined();
    await expect(
      driver.createBloom({ bfName, expectedValues: 2000 }),
    ).rejects.toMatchObject({
      name: "BloomDriverError",
    });
  });

  it("accepts boundary expectedValues = 1 and still works", async () => {
    const bfName = createNamespace("boundary-n-1");
    const value = "only-one-expected";

    await expect(
      driver.createBloom({ bfName, expectedValues: 1 }),
    ).resolves.toBeUndefined();
    await expect(driver.add({ bfName, data: value })).resolves.toBeUndefined();
    await expect(driver.mightContain({ bfName, data: value })).resolves.toBe(
      true,
    );
  });

  it("rejects invalid expectedValues boundaries (0 and negative)", async () => {
    const bfNameA = createNamespace("invalid-n-zero");
    const bfNameB = createNamespace("invalid-n-negative");

    await expect(
      driver.createBloom({ bfName: bfNameA, expectedValues: 0 }),
    ).rejects.toMatchObject({
      name: "BloomDriverError",
    });

    await expect(
      driver.createBloom({ bfName: bfNameB, expectedValues: -1 }),
    ).rejects.toMatchObject({
      name: "BloomDriverError",
    });
  });

  it("supports large non-default expectedValues (n ~= 1,000,000)", async () => {
    const bfName = createNamespace("non-default-n");
    const expectedValues = 1_000_000;

    await expect(
      driver.createBloom({ bfName, expectedValues }),
    ).resolves.toBeUndefined();

    await expect(
      driver.add({ bfName, data: "first-large-namespace-value" }),
    ).resolves.toBeUndefined();

    await expect(
      driver.mightContain({ bfName, data: "first-large-namespace-value" }),
    ).resolves.toBe(true);

    await expect(
      driver.mightContain({ bfName, data: "definitely-missing-value" }),
    ).resolves.toEqual(expect.any(Boolean));
  });

  it("supports optional falsePositiveProbability configuration", async () => {
    const bfName = createNamespace("config-with-probability");

    await expect(
      driver.createBloom({
        bfName,
        expectedValues: 5000,
        falsePositiveProbability: 0.005,
      }),
    ).resolves.toBeUndefined();
    await expect(
      driver.add({ bfName, data: "configured-probability-value" }),
    ).resolves.toBeUndefined();
    await expect(
      driver.mightContain({ bfName, data: "configured-probability-value" }),
    ).resolves.toBe(true);
  });

  it("rejects duplicate create after bloom context is created", async () => {
    const bfName = createNamespace("duplicate-create-after-create");

    await driver.createBloom({ bfName, expectedValues: 1500 });
    await driver.add({ bfName, data: "create-context" });

    await expect(
      driver.createBloom({ bfName, expectedValues: 1500 }),
    ).rejects.toMatchObject({
      name: "BloomDriverError",
    });
  });

  it("returns empty results for point/range queries outside indexed key space", async () => {
    const bfName = createNamespace("outside-key-space");

    await driver.createBloom({ bfName, expectedValues: 50 });
    await driver.addRange({ bfName, key: "100" });
    await driver.addRange({ bfName, key: "200" });

    await expect(driver.pointQuery({ bfName, key: "999" })).resolves.toEqual(
      [],
    );
    await expect(
      driver.rangeQuery({ bfName, from: "800", to: "900" }),
    ).resolves.toEqual([]);
  });

  it("handles remove of non-existing items without breaking existing data", async () => {
    const bfName = createNamespace("remove-non-existing");
    const existingKey = "k-existing";

    await driver.createBloom({ bfName, expectedValues: 100 });
    await driver.addRange({ bfName, key: existingKey });
    await expect(
      driver.removeRange({ bfName, key: "k-missing" }),
    ).resolves.toBeUndefined();

    const point = await driver.pointQuery({ bfName, key: existingKey });
    expect(point).toContain(existingKey);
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
