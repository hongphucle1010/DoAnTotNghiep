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
        return { body: "1, 2,3" };
      }
      if (req.url?.startsWith("/rangelh/range-query")) {
        return { body: "8,9" };
      }

      return { body: "" };
    });

    const driver = new BloomFilterDriver({ baseUrl });
    await driver.add({ bfName: "orders", data: "A001" });
    const contains = await driver.mightContain({
      bfName: "orders",
      data: "A001",
    });
    await driver.remove({ bfName: "orders", data: "A001" });
    await driver.addRange({ bfName: "orders", key: "10", ptr: 42 });
    await driver.removeRange({ bfName: "orders", key: "10", ptr: 42 });
    const point = await driver.pointQuery({ bfName: "orders", key: "10" });
    const range = await driver.rangeQuery({
      bfName: "orders",
      from: "01",
      to: "10",
    });

    expect(contains).toBe(true);
    expect(point).toEqual([1, 2, 3]);
    expect(range).toEqual([8, 9]);

    expect(requests[0]).toMatchObject({
      method: "POST",
      url: "/bloom/add",
    });
    expect(JSON.parse(requests[0].body)).toEqual({
      bfName: "orders",
      data: "A001",
    });

    expect(requests[1]).toMatchObject({
      method: "GET",
      url: "/bloom/might-contain?bfName=orders&data=A001",
    });

    expect(requests[2]).toMatchObject({
      method: "POST",
      url: "/bloom/remove",
    });
    expect(JSON.parse(requests[2].body)).toEqual({
      bfName: "orders",
      data: "A001",
    });

    expect(requests[3]).toMatchObject({
      method: "POST",
      url: "/rangelh/add",
    });
    expect(JSON.parse(requests[3].body)).toEqual({
      bfName: "orders",
      key: "10",
      ptr: 42,
    });

    expect(requests[4]).toMatchObject({
      method: "POST",
      url: "/rangelh/remove",
    });
    expect(JSON.parse(requests[4].body)).toEqual({
      bfName: "orders",
      key: "10",
      ptr: 42,
    });

    expect(requests[5]).toMatchObject({
      method: "GET",
      url: "/rangelh/point-query?bfName=orders&key=10",
    });

    expect(requests[6]).toMatchObject({
      method: "GET",
      url: "/rangelh/range-query?bfName=orders&from=01&to=10",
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
});
