import assert from "node:assert/strict";
import test from "node:test";
import type { AddressInfo } from "node:net";

import express from "express";

import { errorHandler } from "./error-handler.js";
import { authIpRateLimit } from "./rate-limit.js";
import { DEFAULT_TRUST_PROXY_HOPS, trustProxyHops } from "./trust-proxy.js";

const REAL_CLIENT = "203.0.113.7";
const NPM_ADDRESS = "172.18.0.2";

/** The API behind production's two proxies: the test socket stands in for the
 *  web container's nginx, and the header carries what reaches the API once
 *  Nginx Proxy Manager appended the client and nginx appended NPM. Whatever
 *  the client sent itself comes first. */
async function loginAttemptsWithForgedHeaders(
  trustProxy: number | boolean,
  attempts: number,
) {
  const previous = {
    max: process.env.AUTH_RATE_LIMIT_MAX,
    window: process.env.AUTH_RATE_LIMIT_WINDOW_MS,
  };
  process.env.AUTH_RATE_LIMIT_MAX = "2";
  process.env.AUTH_RATE_LIMIT_WINDOW_MS = "60000";
  const limiter = authIpRateLimit();
  for (const [key, value] of [
    ["AUTH_RATE_LIMIT_MAX", previous.max],
    ["AUTH_RATE_LIMIT_WINDOW_MS", previous.window],
  ] as const) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }

  const app = express();
  app.set("trust proxy", trustProxy);
  const seenIps: string[] = [];
  app.post("/auth/login", limiter, (req, res) => {
    seenIps.push(req.ip ?? "");
    res.json({ ok: true });
  });
  app.use(errorHandler);

  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;

  const statuses: number[] = [];
  try {
    for (let i = 0; i < attempts; i += 1) {
      const forged = `198.51.100.${i + 1}`;
      const res = await fetch(`http://127.0.0.1:${port}/auth/login`, {
        method: "POST",
        headers: {
          "x-forwarded-for": `${forged}, ${REAL_CLIENT}, ${NPM_ADDRESS}`,
        },
      });
      statuses.push(res.status);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  return { statuses, seenIps };
}

test("trusting every proxy lets a forged X-Forwarded-For reset the login limit", async () => {
  const { statuses, seenIps } = await loginAttemptsWithForgedHeaders(true, 4);

  assert.deepEqual(statuses, [200, 200, 200, 200]);
  assert.deepEqual(seenIps, [
    "198.51.100.1",
    "198.51.100.2",
    "198.51.100.3",
    "198.51.100.4",
  ]);
});

test("trusting production's hop count keys the login limit on the real client", async () => {
  const { statuses, seenIps } = await loginAttemptsWithForgedHeaders(
    trustProxyHops(undefined),
    4,
  );

  assert.deepEqual(statuses, [200, 200, 429, 429]);
  assert.deepEqual(seenIps, [REAL_CLIENT, REAL_CLIENT]);
});

test("TRUST_PROXY_HOPS defaults to production's two proxies", () => {
  assert.equal(DEFAULT_TRUST_PROXY_HOPS, 2);
  assert.equal(trustProxyHops(undefined), 2);
  assert.equal(trustProxyHops(""), 2);
});

test("TRUST_PROXY_HOPS takes any non-negative integer", () => {
  assert.equal(trustProxyHops("0"), 0);
  assert.equal(trustProxyHops("1"), 1);
  assert.equal(trustProxyHops("3"), 3);
});

test("TRUST_PROXY_HOPS refuses anything else rather than trusting too much", () => {
  for (const raw of ["true", "-1", "1.5", "loopback", "2,3"]) {
    assert.throws(() => trustProxyHops(raw), /TRUST_PROXY_HOPS/);
  }
});
