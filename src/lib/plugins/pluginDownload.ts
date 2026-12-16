/**
 * Network side of the plugin manager: downloads a file (with a size cap,
 * a timeout and a few redirects) and fetches/validates a repository.
 * Only https is allowed, plus http to localhost (tests, local repositories).
 */
import http from "http";
import https from "https";
import { validateRepository, PluginRepository } from "./pluginRepository";

export const MAX_DOWNLOAD_BYTES = 50 * 1024 * 1024;
export const MAX_REPOSITORY_BYTES = 2 * 1024 * 1024;

const isAllowedUrl = (u: URL): boolean =>
  u.protocol === "https:" ||
  (u.protocol === "http:" &&
    (u.hostname === "localhost" || u.hostname === "127.0.0.1"));

export interface DownloadOptions {
  maxBytes?: number;
  timeoutMs?: number;
  maxRedirects?: number;
}

export const downloadBuffer = (
  url: string,
  options: DownloadOptions = {},
): Promise<Buffer> => {
  const maxBytes = options.maxBytes || MAX_DOWNLOAD_BYTES;
  const timeoutMs = options.timeoutMs || 30000;
  const maxRedirects =
    options.maxRedirects === undefined ? 5 : options.maxRedirects;

  return new Promise((resolve, reject) => {
    const get = (current: string, redirectsLeft: number) => {
      let u: URL;
      try {
        u = new URL(current);
      } catch (e) {
        reject(new Error(`Invalid address: ${current}`));
        return;
      }
      if (!isAllowedUrl(u)) {
        reject(new Error(`Only https addresses are allowed: ${current}`));
        return;
      }
      const lib = u.protocol === "https:" ? https : http;
      const req = lib.get(
        {
          protocol: u.protocol,
          hostname: u.hostname,
          port: u.port || undefined,
          path: u.pathname + u.search,
        },
        (res) => {
          const status = res.statusCode || 0;
          if (status >= 300 && status < 400 && res.headers.location) {
            res.resume();
            if (redirectsLeft <= 0) {
              reject(new Error("Too many redirects"));
              return;
            }
            get(new URL(res.headers.location, u).toString(), redirectsLeft - 1);
            return;
          }
          if (status !== 200) {
            res.resume();
            reject(new Error(`Download failed (HTTP ${status}): ${current}`));
            return;
          }
          const chunks: Buffer[] = [];
          let size = 0;
          res.on("data", (chunk: Buffer) => {
            size += chunk.length;
            if (size > maxBytes) {
              req.abort();
              reject(new Error("The file is too big"));
              return;
            }
            chunks.push(chunk);
          });
          res.on("end", () => resolve(Buffer.concat(chunks)));
          res.on("error", reject);
        },
      );
      req.setTimeout(timeoutMs, () => {
        req.abort();
        reject(new Error("The server does not answer (timeout)"));
      });
      req.on("error", reject);
    };
    get(url, maxRedirects);
  });
};

/** Downloads and validates a repository.json. Throws with the problems. */
export const fetchRepository = async (
  url: string,
): Promise<PluginRepository> => {
  const data = await downloadBuffer(url, { maxBytes: MAX_REPOSITORY_BYTES });
  let json: unknown;
  try {
    json = JSON.parse(data.toString("utf8"));
  } catch (e) {
    throw new Error("The repository is not a valid JSON file");
  }
  const result = validateRepository(json);
  if (!result.repository) {
    throw new Error(`Invalid repository: ${result.problems.join("; ")}`);
  }
  return result.repository;
};
