import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { extname } from "node:path";
import { coordinates, coordinatesYaml, saveCoordinates } from "./coordinates.ts";
import { type ImageTarget, imageDocument, imageSize } from "./image.ts";
import { inspectHtml } from "./ui.ts";

/** Only the explicitly selected image is served, never a project folder. */
export async function startInspect(
  target: ImageTarget,
  options: { open?: boolean; log?: (value: string) => void } = {},
) {
  const size = await imageSize(target.image);
  const log = options.log ?? console.log;
  const initial = target.yaml ? imageDocument(target.yaml).toJS()?.[target.key] : undefined;
  let data = coordinates({ crop: [0, 0, size.width, size.height], hotspots: [], groups: [] }, size);
  if (initial?.crop) {
    data = coordinates(
      {
        crop: initial.crop,
        ...(initial.zoom_target ? { zoom_target: initial.zoom_target } : {}),
        hotspots: initial.hotspots ?? [],
        groups: initial.groups ?? [],
      },
      size,
    );
  }
  const prefix = `/${randomUUID()}/`;
  let origin = "";
  const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
    );
    try {
      if (
        req.headers.host !== new URL(origin).host ||
        (req.headers.origin && req.headers.origin !== origin)
      ) {
        res.writeHead(403).end("Forbidden origin");
        return;
      }
      if (req.method === "GET" && req.url === prefix) {
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.end(inspectHtml(size.width, size.height, data));
      } else if (req.method === "GET" && req.url === `${prefix}image`) {
        const types: Record<string, string> = {
          ".png": "image/png",
          ".jpg": "image/jpeg",
          ".jpeg": "image/jpeg",
          ".gif": "image/gif",
          ".webp": "image/webp",
          ".avif": "image/avif",
          ".svg": "image/svg+xml",
        };
        res.setHeader(
          "Content-Type",
          types[extname(target.image).toLowerCase()] ?? "application/octet-stream",
        );
        res.end(readFileSync(target.image));
      } else if (req.method === "POST" && req.url === `${prefix}action`) {
        if (req.headers["content-type"] !== "application/json") {
          res.writeHead(415).end("Use application/json");
          return;
        }
        let source = "";
        for await (const chunk of req) {
          source += chunk.toString();
          if (Buffer.byteLength(source) > 65536) throw new Error("Request is too large.");
        }
        const body = JSON.parse(source);
        if (body.action !== "copy" && body.action !== "save") {
          throw new Error("Unknown inspect action.");
        }
        const next = coordinates(body.coordinates, size);
        if (body.action === "save") {
          saveCoordinates(target, next);
        } else log(coordinatesYaml(target, next));
        data = next;
        res.setHeader("Content-Type", "text/plain; charset=utf-8");
        res.end(
          body.action === "save"
            ? "Saved coordinates to text.yaml."
            : "YAML printed in the terminal.",
        );
      } else res.writeHead(404).end("Not found");
    } catch (error) {
      res
        .writeHead(400, { "Content-Type": "text/plain; charset=utf-8" })
        .end(error instanceof Error ? error.message : String(error));
    }
  });
  await new Promise<void>((done, fail) => {
    server.once("error", fail);
    server.listen(0, "127.0.0.1", done);
  });
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const url = `${origin}${prefix}`;
  if (options.open !== false) {
    const [command, args]: [string, string[]] =
      process.platform === "darwin"
        ? ["open", [url]]
        : process.platform === "win32"
          ? ["cmd", ["/c", "start", "", url]]
          : ["xdg-open", [url]];
    const child = spawn(command, args, { stdio: "ignore", detached: true });
    child.once("error", () => log(`Could not open the browser. Open ${url} manually.`));
    child.unref();
  }
  return {
    url,
    close: () =>
      new Promise<void>((done, fail) => server.close((error) => (error ? fail(error) : done()))),
  };
}
