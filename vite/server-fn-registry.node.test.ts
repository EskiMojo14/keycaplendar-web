import * as fsPromises from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import * as url from "node:url";

import { build, type Plugin } from "vite-plus";
import { expect, test } from "vite-plus/test";

import serverFnRegistry from "./server-fn-registry";

async function withRegistryFixture(run: (root: string, output: URL) => Promise<void>) {
  await using tempDir = await fsPromises.mkdtempDisposable(
    path.join(os.tmpdir(), "server-fn-registry-"),
  );
  const root = await fsPromises.realpath(tempDir.path);
  const output = url.pathToFileURL(path.join(root, "registry.gen.ts"));
  await fsPromises.mkdir(path.join(root, "src"));
  await fsPromises.writeFile(
    path.join(root, "src/example.ts"),
    "const original = () => {}; export { original, original as alias }; export default original;",
  );
  await run(root, output);
}

async function buildFixture(root: string, output: URL, provider: string) {
  const fixture: Plugin = {
    name: "test-provider-transform",
    transform(_code, id) {
      if (id !== path.join(root, "src/example.ts")) return null;
      return provider;
    },
  };
  await build({
    configFile: false,
    root,
    logLevel: "silent",
    define: { "process.env.TSS_SERVER_FN_BASE": '"/_serverFn/"' },
    plugins: [fixture, serverFnRegistry(output)],
    build: {
      ssr: "src/example.ts",
      outDir: "dist",
      rolldownOptions: { external: ["@tanstack/react-start/server-rpc"] },
    },
  });
}

test("generates typed references for local aliases and default exports", async () => {
  await withRegistryFixture(async (root, output) => {
    await buildFixture(
      root,
      output,
      `import { createServerRpc as rpc } from "@tanstack/react-start/server-rpc";
       const stub = rpc({ id: "abc", name: "original", filename: "src/example.ts" });
       export { stub };`,
    );
    const registry = await fsPromises.readFile(output, "utf8");
    expect(registry).toContain('"original": serverFnRef');
    expect(registry).toContain('"alias": serverFnRef');
    expect(registry).toContain('"default": serverFnRef');
    expect(registry).toContain('"*/_serverFn/abc"');
  });
});

test("rejects malformed compiler metadata without replacing the registry", async () => {
  await withRegistryFixture(async (root, output) => {
    await fsPromises.writeFile(output, "existing registry");
    await expect(
      buildFixture(
        root,
        output,
        `import { createServerRpc } from "@tanstack/react-start/server-rpc";
         const stub = createServerRpc({ id: "abc", name: "original" });
         export { stub };`,
      ),
    ).rejects.toThrow("Incomplete createServerRpc metadata");
    expect(await fsPromises.readFile(output, "utf8")).toBe("existing registry");
  });
});

test("rejects conflicting compiler IDs", async () => {
  await withRegistryFixture(async (root, output) => {
    await expect(
      buildFixture(
        root,
        output,
        `import { createServerRpc } from "@tanstack/react-start/server-rpc";
         const first = createServerRpc({ id: "abc", name: "original", filename: "src/example.ts" });
         const second = createServerRpc({ id: "abc", name: "other", filename: "src/example.ts" });
         export { first, second };`,
      ),
    ).rejects.toThrow("Conflicting server-function ID");
  });
});
