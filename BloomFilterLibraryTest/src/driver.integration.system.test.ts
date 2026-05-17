import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { afterEach, describe, expect, it } from "@jest/globals";
import { AddressInfo } from "node:net";
import { BloomFilterDriver } from "../../BloomFilterDriver/src/BloomFilterDriver";

type RequestLog = {
  method: string;
  url: string;
  headers: IncomingMessage["headers"];
  body: string;
};

type RouteHandler = (
  req: IncomingMessage,
  body: string,
) => {
  status?: number;
  body?: string;
  delayMs?: number;
};

const readBody = async (req: IncomingMessage): Promise<string> => {
  const chunks: Buffer[] = [];

  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  return Buffer.concat(chunks).toString("utf8");
};

describe("BloomFilterDriver integration (migrated to library test package)", () => {
  let baseUrl: string;
  let closeServer: () => Promise<void>;
  let requests: RequestLog[];

  const startServer = async (routeHandler: RouteHandler): Promise<void> => {
    requests = [];

    const server = createServer(
      async (req: IncomingMessage, res: ServerResponse) => {
        const body = await readBody(req);
        requests.push({
          method: req.method ?? "",
          url: req.url ?? "",
          headers: req.headers,
          body,
        });

        const routeResult = routeHandler(req, body);
        const status = routeResult.status ?? 200;
        const responseBody = routeResult.body ?? "";
        const delayMs = routeResult.delayMs ?? 0;

        setTimeout(() => {
          res.statusCode = status;
          res.setHeader("Content-Type", "text/plain");
          res.end(responseBody);
        }, delayMs);
      },
    );

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });

    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
    closeServer = async () => {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });
    };
  };

  afterEach(async () => {
    if (closeServer) {
      await closeServer();
    }
  });

  it("sends expected payload and parses responses for bloom + range operations", async () => {
    await startServer((req) => {
      if (req.url?.startsWith("/bloom/might-contain")) {
        return { body: "true" };
      }
      if (req.url?.startsWith("/rangelh/point-query")) {
        return { body: "k1,k2,k3" };
      }
      if (req.url?.startsWith("/rangelh/range-query")) {
        return { body: "r8,r9" };
      }
      if (req.url?.startsWith("/rangelh/aggregate")) {
        return { body: "20" };
      }

      return { body: "" };
    });

    const driver = new BloomFilterDriver({ baseUrl });
    await driver.createBloom({ bfName: "orders", expectedValues: 4096 });
    await driver.createRange({
      bfName: "orders",
      config: {
        masterInitNumBucket: 16,
        masterSplitPolicy: 0.75,
        expectedNItems: 4096,
        fpProbBloomRF: 0.01,
        deltaBloomRF: 4,
        keyLength: 64,
        maxBytesString: 8,
        floatScale: 1000,
      },
    });
    await driver.add({ bfName: "orders", data: "A001" });
    const contains = await driver.mightContain({
      bfName: "orders",
      data: "A001",
    });
    await driver.remove({ bfName: "orders", data: "A001" });
    await driver.addRange({ bfName: "orders", key: "10" });
    await driver.removeRange({ bfName: "orders", key: "10" });
    const point = await driver.pointQuery({ bfName: "orders", key: "10" });
    const range = await driver.rangeQuery({
      bfName: "orders",
      from: "01",
      to: "10",
    });
    const aggregate = await driver.aggregate({
      bfName: "orders",
      from: "01",
      to: "10",
      op: "max",
    });

    expect(contains).toBe(true);
    expect(point).toEqual(["k1", "k2", "k3"]);
    expect(range).toEqual(["r8", "r9"]);
    expect(aggregate).toBe(20);

    expect(requests[0]).toMatchObject({
      method: "POST",
      url: "/bloom/create",
    });
    expect(JSON.parse(requests[0].body)).toEqual({
      bfName: "orders",
      expectedValues: 4096,
      bloomType: "standard",
    });

    expect(requests[1]).toMatchObject({
      method: "POST",
      url: "/rangelh/create",
    });
    expect(JSON.parse(requests[1].body)).toEqual({
      bfName: "orders",
      masterInitNumBucket: 16,
      masterSplitPolicy: 0.75,
      expectedNItems: 4096,
      fpProbBloomRF: 0.01,
      deltaBloomRF: 4,
      keyLength: 64,
      maxBytesString: 8,
      floatScale: 1000,
    });

    expect(requests[2]).toMatchObject({
      method: "POST",
      url: "/bloom/add",
    });
    expect(JSON.parse(requests[2].body)).toEqual({
      bfName: "orders",
      data: "A001",
    });

    expect(requests[3]).toMatchObject({
      method: "GET",
      url: "/bloom/might-contain?bfName=orders&data=A001",
    });

    expect(requests[4]).toMatchObject({
      method: "POST",
      url: "/bloom/remove",
    });
    expect(JSON.parse(requests[4].body)).toEqual({
      bfName: "orders",
      data: "A001",
    });

    expect(requests[5]).toMatchObject({
      method: "POST",
      url: "/rangelh/add",
    });
    expect(JSON.parse(requests[5].body)).toEqual({
      bfName: "orders",
      key: "10",
    });

    expect(requests[6]).toMatchObject({
      method: "POST",
      url: "/rangelh/remove",
    });
    expect(JSON.parse(requests[6].body)).toEqual({
      bfName: "orders",
      key: "10",
    });

    expect(requests[7]).toMatchObject({
      method: "GET",
      url: "/rangelh/point-query?bfName=orders&key=10",
    });

    expect(requests[8]).toMatchObject({
      method: "GET",
      url: "/rangelh/range-query?bfName=orders&from=01&to=10",
    });
    expect(requests[9]).toMatchObject({
      method: "GET",
      url: "/rangelh/aggregate?bfName=orders&from=01&to=10&op=max",
    });
  });

  it("wraps non-2xx responses as BloomDriverError with status + body", async () => {
    await startServer(() => ({
      status: 500,
      body: "internal process issue",
    }));

    const driver = new BloomFilterDriver({ baseUrl });

    await expect(
      driver.add({ bfName: "orders", data: "A001" }),
    ).rejects.toMatchObject({
      name: "BloomDriverError",
      status: 500,
      responseBody: "internal process issue",
    });
  });

  it("returns timeout error when process does not answer in time", async () => {
    await startServer(() => ({
      body: "slow",
      delayMs: 70,
    }));

    const driver = new BloomFilterDriver({
      baseUrl,
      timeoutMs: 20,
    });

    await expect(
      driver.mightContain({ bfName: "orders", data: "A001" }),
    ).rejects.toMatchObject({
      name: "BloomDriverError",
    });
  });

  it("sends optional falsePositiveProbability in create payload", async () => {
    await startServer(() => ({ body: "" }));

    const driver = new BloomFilterDriver({ baseUrl });
    await driver.createBloom({
      bfName: "orders",
      expectedValues: 5000,
      falsePositiveProbability: 0.005,
    });

    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      method: "POST",
      url: "/bloom/create",
    });
    expect(JSON.parse(requests[0].body)).toEqual({
      bfName: "orders",
      expectedValues: 5000,
      bloomType: "standard",
      falsePositiveProbability: 0.005,
    });
  });

  it("sends counting bloom type and counterBits in create payload", async () => {
    await startServer(() => ({ body: "" }));

    const driver = new BloomFilterDriver({ baseUrl });
    await driver.createBloom({
      bfName: "orders",
      expectedValues: 5000,
      bloomType: "counting",
      counterBits: 6,
    });

    expect(requests).toHaveLength(1);
    expect(JSON.parse(requests[0].body)).toEqual({
      bfName: "orders",
      expectedValues: 5000,
      bloomType: "counting",
      counterBits: 6,
    });
  });

  it("validates payloads at driver boundary and avoids HTTP calls", async () => {
    await startServer(() => ({ body: "" }));

    const driver = new BloomFilterDriver({ baseUrl });

    await expect(
      driver.createBloom({ bfName: "orders", expectedValues: 0 }),
    ).rejects.toMatchObject({ name: "BloomDriverError" });
    await expect(
      driver.createBloom({
        bfName: "orders",
        expectedValues: 100,
        falsePositiveProbability: 1,
      }),
    ).rejects.toMatchObject({ name: "BloomDriverError" });
    await expect(
      driver.createBloom({
        bfName: "orders",
        expectedValues: 100,
        bloomType: "standard",
        counterBits: 4,
      }),
    ).rejects.toMatchObject({ name: "BloomDriverError" });
    await expect(
      driver.createBloom({
        bfName: "orders",
        expectedValues: 100,
        bloomType: "counting",
        counterBits: 0,
      }),
    ).rejects.toMatchObject({ name: "BloomDriverError" });
    await expect(
      driver.aggregate({
        bfName: "orders",
        from: "1",
        to: "2",
        op: "invalid-op" as unknown as "sum",
      }),
    ).rejects.toMatchObject({ name: "BloomDriverError" });
    await expect(
      driver.mightContain({ bfName: "   ", data: "A001" }),
    ).rejects.toMatchObject({ name: "BloomDriverError" });

    expect(requests).toHaveLength(0);
  });

  it("encodes special characters in query params for GET endpoints", async () => {
    await startServer((req) => {
      if (req.url?.startsWith("/bloom/might-contain")) {
        return { body: "false" };
      }
      if (req.url?.startsWith("/rangelh/range-query")) {
        return { body: "v11,v12" };
      }
      return { body: "" };
    });

    const driver = new BloomFilterDriver({ baseUrl });
    const bfName = "orders/special";
    const data = "x y+z/1=?";
    const from = "a b";
    const to = "z+/=?";

    await driver.mightContain({ bfName, data });
    const result = await driver.rangeQuery({ bfName, from, to });

    expect(result).toEqual(["v11", "v12"]);
    expect(requests[0]).toMatchObject({
      method: "GET",
      url: "/bloom/might-contain?bfName=orders%2Fspecial&data=x+y%2Bz%2F1%3D%3F",
    });
    expect(requests[1]).toMatchObject({
      method: "GET",
      url: "/rangelh/range-query?bfName=orders%2Fspecial&from=a+b&to=z%2B%2F%3D%3F",
    });
  });

  it("throws BloomDriverError when aggregate response cannot be parsed", async () => {
    await startServer((req) => {
      if (req.url?.startsWith("/rangelh/aggregate")) {
        return { body: "NaN?" };
      }
      return { body: "" };
    });

    const driver = new BloomFilterDriver({ baseUrl });

    await expect(
      driver.aggregate({
        bfName: "orders",
        from: "1",
        to: "2",
        op: "sum",
      }),
    ).rejects.toMatchObject({
      name: "BloomDriverError",
      message: expect.stringContaining('Unable to parse numeric value "NaN?"'),
    });
  });

  it("sends bench sequential load payload to process endpoint", async () => {
    await startServer((req) => {
      if (req.url?.startsWith("/bloom/bench/load-sequential-keys")) {
        return { body: "OK inserted=100\n" };
      }
      return { body: "" };
    });

    const driver = new BloomFilterDriver({ baseUrl });
    await driver.benchLoadSequentialKeys({
      bfName: "orders",
      from: 1,
      to: 100,
      keyWidth: 10,
    });

    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      method: "POST",
      url: "/bloom/bench/load-sequential-keys",
    });
    expect(JSON.parse(requests[0].body)).toEqual({
      bfName: "orders",
      from: 1,
      to: 100,
      keyWidth: 10,
    });
  });

  it("sends range bulk add payload to process endpoint", async () => {
    await startServer(() => ({ body: "OK inserted=3" }));
    const driver = new BloomFilterDriver({ baseUrl });
    await driver.addRangeBulk({
      bfName: "orders",
      keys: ["100", "200", "300"],
    });

    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      method: "POST",
      url: "/rangelh/add-bulk",
    });
    expect(JSON.parse(requests[0].body)).toEqual({
      bfName: "orders",
      keys: ["100", "200", "300"],
    });
  });
});
