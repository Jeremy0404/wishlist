/** How many reverse proxies stand between the client and the API, each one
 *  appending to X-Forwarded-For. Express trusts exactly that many entries from
 *  the right, so `req.ip` is the address the outermost proxy saw and anything a
 *  client writes into the header itself is ignored.
 *
 *  Production (deploy/README.md): Nginx Proxy Manager, which terminates TLS,
 *  then the web container's nginx, which proxies /api/ here. That is 2 hops.
 *
 *  Never `true`: it trusts the whole header, so a client picks its own req.ip
 *  and every per-IP rate limit can be reset with a forged X-Forwarded-For. */
export const DEFAULT_TRUST_PROXY_HOPS = 2;

export function trustProxyHops(
  raw: string | undefined = process.env.TRUST_PROXY_HOPS,
): number {
  if (raw === undefined || raw.trim() === "") return DEFAULT_TRUST_PROXY_HOPS;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(
      `TRUST_PROXY_HOPS must be a non-negative integer, got "${raw}"`,
    );
  }
  return parsed;
}
