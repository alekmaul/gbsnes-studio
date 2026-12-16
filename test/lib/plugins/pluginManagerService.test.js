import fs from "fs";
import os from "os";
import Path from "path";
import http from "http";
import { downloadBuffer, fetchRepository } from "../../../src/lib/plugins/pluginDownload";
import {
  loadRepository,
  rowsFor,
  installFromRepository,
  removePlugin,
} from "../../../src/lib/plugins/pluginManagerService";

const docs = Path.join(__dirname, "../../../docs/plugins");
let server;
let base;
beforeAll((done) => {
  server = http.createServer((req, res) => {
    if (req.url === "/redirect") {
      res.writeHead(302, { Location: "/plugins/repository.json" });
      res.end();
      return;
    }
    if (req.url === "/big") {
      res.writeHead(200);
      res.end(Buffer.alloc(5000));
      return;
    }
    const file = Path.join(docs, Path.basename(req.url));
    if (req.url.startsWith("/plugins/") && fs.existsSync(file)) {
      res.writeHead(200);
      res.end(fs.readFileSync(file));
    } else {
      res.writeHead(404);
      res.end();
    }
  });
  server.listen(0, "127.0.0.1", () => {
    base = `http://127.0.0.1:${server.address().port}`;
    done();
  });
});
afterAll((done) => server.close(done));

let root;
beforeEach(() => {
  root = fs.mkdtempSync(Path.join(os.tmpdir(), "plug-svc-"));
});
afterEach(() => fs.rmdirSync(root, { recursive: true }));

test("download: ok, redirect, 404, size cap, https only", async () => {
  expect((await downloadBuffer(`${base}/plugins/repository.json`)).length).toBeGreaterThan(10);
  expect((await downloadBuffer(`${base}/redirect`)).length).toBeGreaterThan(10);
  await expect(downloadBuffer(`${base}/nope`)).rejects.toThrow(/404/);
  await expect(downloadBuffer(`${base}/big`, { maxBytes: 100 })).rejects.toThrow(/too big/);
  await expect(downloadBuffer("http://example.com/x")).rejects.toThrow(/https/);
});

test("fetchRepository validates", async () => {
  const repo = await fetchRepository(`${base}/plugins/repository.json`);
  expect(repo.plugins.length).toBeGreaterThan(0);
  await expect(fetchRepository(`${base}/plugins/example-sound-pack-1.0.0.zip`)).rejects.toThrow(/JSON/);
});

test("list, install, update status, remove", async () => {
  const url = `${base}/plugins/repository.json`;
  const repo = await loadRepository(url);
  const id = repo.plugins[0].id;
  expect(rowsFor(repo, root, "2.0.0")[0].status).toBe("available");
  await installFromRepository(url, root, repo.plugins[0], "2.0.0");
  expect(fs.existsSync(Path.join(root, "plugins", id, "plugin.json"))).toBe(true);
  expect(rowsFor(repo, root, "2.0.0")[0].status).toBe("installed");
  removePlugin(root, id);
  expect(rowsFor(repo, root, "2.0.0")[0].status).toBe("available");
});
