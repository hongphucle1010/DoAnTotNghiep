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

  const createRangeNamespace = async (
    bfName: string,
    expectedNItems = 10_000,
  ): Promise<void> => {
    await driver.createRange({
      bfName,
      config: {
        masterInitNumBucket: 16,
        masterSplitPolicy: 0.75,
        expectedNItems,
        fpProbBloomRF: 0.01,
        deltaBloomRF: 4,
        keyLength: 64,
        maxBytesString: 8,
        floatScale: 1000,
      },
    });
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

  it("ST-01 Bloom membership lifecycle", async () => {
    const bfName = createNamespace("library-bloom");
    const value = `value-${Date.now()}`;

    // 1) Create namespace.
    await driver.createBloom({ bfName, expectedValues: 5000 });
    // 2) Query before add.
    await expect(driver.mightContain({ bfName, data: value })).resolves.toBe(
      false,
    );
    // 3) Add value.
    await expect(driver.add({ bfName, data: value })).resolves.toBeUndefined();
    // 4) Query after add.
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

  it("ST-02 Counting Bloom deterministic remove", async () => {
    const bfName = createNamespace("library-bloom-counting");
    const value = `value-${Date.now()}`;

    // 1) Create counting namespace.
    await driver.createBloom({
      bfName,
      expectedValues: 5000,
      bloomType: "counting",
      counterBits: 4,
    });
    // 2) Add value.
    await driver.add({ bfName, data: value });
    await expect(driver.mightContain({ bfName, data: value })).resolves.toBe(
      true,
    );
    // 3) Remove value.
    await driver.remove({ bfName, data: value });
    // 4) Query membership.
    await expect(driver.mightContain({ bfName, data: value })).resolves.toBe(
      false,
    );
  });

  it("ST-03 Reject operations before create", async () => {
    const bfName = createNamespace("not-created");
    const value = `value-${Date.now()}`;

    // 1) Skip create step.
    // 2) Call add.
    await expect(driver.add({ bfName, data: value })).rejects.toMatchObject({
      name: "BloomDriverError",
      status: 404,
    });
    // 3) Call mightContain.
    await expect(
      driver.mightContain({ bfName, data: value }),
    ).rejects.toMatchObject({
      name: "BloomDriverError",
      status: 404,
    });
  });

  it("ST-31 Range create is required before range operations", async () => {
    const bfName = createNamespace("range-not-created");
    await driver.createBloom({ bfName, expectedValues: 5000 });

    // 1) Skip range create.
    // 2) Call range add/query/aggregate.
    // 3) Observe status.
    await expect(driver.addRange({ bfName, key: 100 })).rejects.toMatchObject({
      name: "BloomDriverError",
      status: 404,
    });
    await expect(driver.pointQuery({ bfName, key: 100 })).rejects.toMatchObject({
      name: "BloomDriverError",
      status: 404,
    });
    await expect(
      driver.aggregate({ bfName, from: 1, to: 100, op: "count" }),
    ).rejects.toMatchObject({
      name: "BloomDriverError",
      status: 404,
    });
  });

  // ST-07 Range add and query correctness
  it("ST-07 Range add and query correctness", async () => {
    const bfName = createNamespace("library-range");
    const keyA = 1;
    const keyB = 2;
    const keyC = 3;

    await driver.createBloom({ bfName, expectedValues: 5000 });
    await createRangeNamespace(bfName);
    // 1) Add three range keys.
    await driver.addRange({ bfName, key: keyA });
    await driver.addRange({ bfName, key: keyB });
    await driver.addRange({ bfName, key: keyC });

    // 2) Run point query.
    const pointResult = await driver.pointQuery({
      bfName,
      key: keyB,
    });
    expect(pointResult).toContain(keyB.toString());

    // 3) Run range query.
    const rangeResult = await driver.rangeQuery({
      bfName,
      from: keyA,
      to: keyC,
    });
    expect(rangeResult).toEqual(expect.arrayContaining([keyA.toString(), keyB.toString(), keyC.toString()]));
  });

  it("ST-08 Numeric aggregate correctness", async () => {
    const bfName = createNamespace("library-range-aggregate");
    await driver.createBloom({ bfName, expectedValues: 100 });
    await createRangeNamespace(bfName, 100);
    // 1) Add numeric-string keys (e.g., 10, 20).
    await driver.addRange({ bfName, key: 10 });
    await driver.addRange({ bfName, key: 20 });

    // 2) Run max/min/sum/count aggregate.
    await expect(
      driver.aggregate({ bfName, from: 10, to: 20, op: "max" }),
    ).resolves.toBe(20);
    await expect(
      driver.aggregate({ bfName, from: 10, to: 20, op: "min" }),
    ).resolves.toBe(10);
    await expect(
      driver.aggregate({ bfName, from: 10, to: 20, op: "sum" }),
    ).resolves.toBe(30);
    await expect(
      driver.aggregate({ bfName, from: 10, to: 20, op: "count" }),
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

  // ST-25 URL encoding robustness
  it("ST-25 URL encoding robustness", async () => {
    const bfName = createNamespace("special-chars");
    // 1) Prepare special characters in bfName/data/from/to.
    const value = "item with space & plus+slash/equals=ok";
    const key = 123456789; // Lưu ý: Key của Range bắt buộc phải là số nguyên (uint64)

    await driver.createBloom({ bfName, expectedValues: 5000 });
    await createRangeNamespace(bfName);
    await driver.add({ bfName, data: value });

    // 2) Send GET requests.
    await expect(driver.mightContain({ bfName, data: value })).resolves.toBe(
      true,
    );

    await driver.addRange({ bfName, key });
    const pointResult = await driver.pointQuery({ bfName, key });
    expect(pointResult).toContain(key.toString());
  });

  it("ST-30 Process restart namespace requirement", async () => {
    const bfName = createNamespace("restart-availability");
    const beforeRestartData = `before-${Date.now()}`;
    const afterRestartData = `after-${Date.now()}`;

    // 1) Create and use namespace.
    await driver.createBloom({ bfName, expectedValues: 5000 });
    await driver.add({ bfName, data: beforeRestartData });
    await expect(
      driver.mightContain({ bfName, data: beforeRestartData }),
    ).resolves.toBe(true);

    // 2) Restart process.
    await restartProcess();

    // 3) Retry operation without re-create.
    await expect(
      driver.mightContain({ bfName, data: afterRestartData }),
    ).rejects.toMatchObject({ name: "BloomDriverError", status: 404 });
    
    // 4) Re-create and retry.
    await driver.createBloom({ bfName, expectedValues: 5000 });
    await expect(
      driver.add({ bfName, data: afterRestartData }),
    ).resolves.toBeUndefined();
    await expect(
      driver.mightContain({ bfName, data: afterRestartData }),
    ).resolves.toBe(true);
  });

  // ST-10 Range state after restart
  it("ST-10 Range state after restart", async () => {
    const bfName = createNamespace("range-restart");
    const key = Date.now(); // Đã đổi sang số nguyên
    await driver.createBloom({ bfName, expectedValues: 5000 });
    await createRangeNamespace(bfName);
    // 1) Add range item.
    await driver.addRange({ bfName, key });
    await expect(driver.pointQuery({ bfName, key })).resolves.toContain(key.toString());

    // 2) Restart process.
    await restartProcess();

    // 3) Query same key again.
    await expect(driver.pointQuery({ bfName, key })).rejects.toMatchObject({
      name: "BloomDriverError",
      status: 404,
    });
  });

  // ST-11 Quick succession operations
  it("ST-11 Quick succession operations", async () => {
    const bfName = createNamespace("quick-ops");
    const entries = Array.from({ length: 5 }, (_, index) => 1000 + index); // Chỉ tạo số nguyên

    await driver.createBloom({ bfName, expectedValues: 5000 });
    await createRangeNamespace(bfName);
    // 1) Send multiple parallel addRange requests.
    await Promise.all(
      entries.map((key) => driver.addRange({ bfName, key })),
    );

    // 2) Send pointQuery for each key.
    const results = await Promise.all(
      entries.map((key) => driver.pointQuery({ bfName, key })),
    );

    results.forEach((result, index) => {
      expect(result).toContain(entries[index].toString());
    });
  });

  // ST-12 Namespace isolation by bfName
  it("ST-12 Namespace isolation by bfName", async () => {
    const key = Date.now(); // Đã đổi sang số nguyên
    const bfA = createNamespace("namespace-a");
    const bfB = createNamespace("namespace-b");

    // 1) Create two namespaces.
    await driver.createBloom({ bfName: bfA, expectedValues: 5000 });
    await driver.createBloom({ bfName: bfB, expectedValues: 5000 });
    await createRangeNamespace(bfA);
    await createRangeNamespace(bfB);
    
    // 2) Insert same key into each namespace.
    await driver.addRange({ bfName: bfA, key });
    await driver.addRange({ bfName: bfB, key });

    // 3) Query both namespaces.
    const resultA = await driver.pointQuery({ bfName: bfA, key });
    const resultB = await driver.pointQuery({ bfName: bfB, key });

    expect(resultA).toContain(key.toString());
    expect(resultB).toContain(key.toString());
  });

  it("surfaces process HTTP errors as BloomDriverError (Invalid Payload)", async () => {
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

  it("ST-04 Duplicate create rejection", async () => {
    const bfName = createNamespace("configured-expected-values");

    // 1) Create namespace.
    await expect(
      driver.createBloom({ bfName, expectedValues: 2000 }),
    ).resolves.toBeUndefined();
    
    // 2) Create same namespace again.
    await expect(
      driver.createBloom({ bfName, expectedValues: 2000 }),
    ).rejects.toMatchObject({
      name: "BloomDriverError",
    });
  });

  it("ST-13 BVA lower valid expectedValues", async () => {
    const bfName = createNamespace("boundary-n-1");
    const value = "only-one-expected";

    // 1) Create namespace with expectedValues = 1.
    await expect(
      driver.createBloom({ bfName, expectedValues: 1 }),
    ).resolves.toBeUndefined();
    // 2) Add value.
    await expect(driver.add({ bfName, data: value })).resolves.toBeUndefined();
    // 3) Query membership.
    await expect(driver.mightContain({ bfName, data: value })).resolves.toBe(
      true,
    );
  });

  it("ST-14 BVA invalid expectedValues", async () => {
    const bfNameA = createNamespace("invalid-n-zero");
    const bfNameB = createNamespace("invalid-n-negative");

    // 1) Try expectedValues = 0.
    await expect(
      driver.createBloom({ bfName: bfNameA, expectedValues: 0 }),
    ).rejects.toMatchObject({
      name: "BloomDriverError",
    });

    // 2) Try expectedValues negative.
    await expect(
      driver.createBloom({ bfName: bfNameB, expectedValues: -1 }),
    ).rejects.toMatchObject({
      name: "BloomDriverError",
    });
  });

  it("ST-06 Large expectedValues behavior", async () => {
    const bfName = createNamespace("non-default-n");
    const expectedValues = 1_000_000;

    // 1) Create namespace with expectedValues = 1,000,000.
    await expect(
      driver.createBloom({ bfName, expectedValues }),
    ).resolves.toBeUndefined();

    // 2) Add value.
    await expect(
      driver.add({ bfName, data: "first-large-namespace-value" }),
    ).resolves.toBeUndefined();

    // 3) Query membership.
    await expect(
      driver.mightContain({ bfName, data: "first-large-namespace-value" }),
    ).resolves.toBe(true);

    await expect(
      driver.mightContain({ bfName, data: "definitely-missing-value" }),
    ).resolves.toEqual(expect.any(Boolean));
  });

  it("ST-05 Optional probability config", async () => {
    const bfName = createNamespace("config-with-probability");

    // 1) Create namespace with falsePositiveProbability.
    await expect(
      driver.createBloom({
        bfName,
        expectedValues: 5000,
        falsePositiveProbability: 0.005,
      }),
    ).resolves.toBeUndefined();
    // 2) Add value.
    await expect(
      driver.add({ bfName, data: "configured-probability-value" }),
    ).resolves.toBeUndefined();
    // 3) Query membership.
    await expect(
      driver.mightContain({ bfName, data: "configured-probability-value" }),
    ).resolves.toBe(true);
  });

  it("ST-20 EP duplicate create after context use", async () => {
    const bfName = createNamespace("duplicate-create-after-create");

    // 1) Create namespace.
    await driver.createBloom({ bfName, expectedValues: 1500 });
    // 2) Use namespace in operation.
    await driver.add({ bfName, data: "create-context" });

    // 3) Create same namespace again.
    await expect(
      driver.createBloom({ bfName, expectedValues: 1500 }),
    ).rejects.toMatchObject({
      name: "BloomDriverError",
    });
  });

  it("ST-09 Query outside key space", async () => {
    const bfName = createNamespace("outside-key-space");

    await driver.createBloom({ bfName, expectedValues: 50 });
    await createRangeNamespace(bfName, 100);
    // 1) Insert bounded keys.
    await driver.addRange({ bfName, key: 100 });
    await driver.addRange({ bfName, key: 200 });

    // 2) Query point outside space.
    await expect(driver.pointQuery({ bfName, key: 999 })).resolves.toEqual(
      [],
    );
    // 3) Query range outside interval.
    await expect(
      driver.rangeQuery({ bfName, from: 800, to: 900 }),
    ).resolves.toEqual([]);
  });

  // Tên test: handles remove of non-existing items without breaking existing data
  // Mô tả: Kiểm tra việc xóa Range key không tồn tại sẽ không gây lỗi hoặc hỏng dữ liệu hiện tại
  it("handles remove of non-existing items without breaking existing data", async () => {
    const bfName = createNamespace("remove-non-existing");
    const existingKey = 100; // Dùng số nguyên thay vì "k-existing"

    await driver.createBloom({ bfName, expectedValues: 100 });
    await createRangeNamespace(bfName, 100);
    await driver.addRange({ bfName, key: existingKey });
    await expect(
      driver.removeRange({ bfName, key: 200 }), // Dùng 200 thay vì "k-missing"
    ).resolves.toBeUndefined();

    const point = await driver.pointQuery({ bfName, key: existingKey });
    expect(point).toContain(existingKey.toString());
  });

  it("ST-23 Unreachable process handling", async () => {
    // 1) Configure driver to closed port.
    const unreachableDriver = new BloomFilterDriver({
      baseUrl: "http://127.0.0.1:65534",
      timeoutMs: 1000,
    });

    // 2) Send request.
    await expect(
      unreachableDriver.mightContain({
        bfName: createNamespace("unreachable"),
        data: "x",
      }),
    ).rejects.toBeInstanceOf(BloomDriverError);
  });
});
