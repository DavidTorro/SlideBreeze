import { createServer, type ViteDevServer } from "vite";
import slidebreeze from "./vite-plugin.ts";

export interface DevServerOptions {
  /** Port to listen on; Vite's default (5173, or the next free one) when left out. */
  readonly port?: number;
  /** Opens the presentation in the browser once the server listens. */
  readonly open?: boolean;
  /**
   * For a command that reports the problems itself (`check`): Vite prints nothing and leaves the
   * page's console alone instead of forwarding it to the terminal.
   */
  readonly quiet?: boolean;
}

/**
 * Starts the `dev` preview of a presentation (spec §5.1, §14): Vite with the SlideBreeze plugin and
 * nothing else, so a project needs no `vite.config.ts`. Saving a file updates the page.
 *
 * @param root Absolute path of the presentation root.
 */
export async function startDevServer(
  root: string,
  options: DevServerOptions = {},
): Promise<ViteDevServer> {
  const server = await createServer({
    root,
    configFile: false,
    plugins: [slidebreeze()],
    ...(options.quiet ? { logLevel: "silent" as const } : {}),
    server: {
      ...(options.quiet ? { forwardConsole: false } : {}),
      ...(options.port === undefined ? {} : { port: options.port }),
      ...(options.open ? { open: true } : {}),
    },
  });
  await server.listen();
  return server;
}
