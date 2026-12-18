import * as fsPromises from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";

import { build, type Rolldown } from "vite-plus";
import { expect, test } from "vite-plus/test";

import { symbolsUrl } from "#/shared/components/symbol";
import { code } from "#/utils";

import materialSymbols from "./symbols";

interface FixtureResult {
  warnings: Array<Rolldown.RollupLog>;
  output: string;
}

async function buildFixture(source: string): Promise<FixtureResult> {
  await using tempDir = await fsPromises.mkdtempDisposable(path.join(os.tmpdir(), "symbols-"));
  const root = await fsPromises.realpath(tempDir.path);
  await fsPromises.mkdir(path.join(root, "src"));
  await fsPromises.writeFile(path.join(root, "src/example.tsx"), source);

  const warnings: Array<Rolldown.RollupLog> = [];
  const result = await build({
    configFile: false,
    root,
    logLevel: "silent",
    plugins: [materialSymbols({ knownSymbols: ["registered_icon"] })],
    build: {
      ssr: "src/example.tsx",
      write: false,
      rolldownOptions: {
        external: [/^[^./]/],
        onLog(level, log) {
          if (level === "warn" && log.plugin === "used-symbols:collect") warnings.push(log);
        },
      },
    },
  });

  const [bundle] = Array.isArray(result) ? result : [result];
  if (!bundle || !("output" in bundle)) throw new Error("Expected a single bundle from build().");

  return { warnings, output: bundle.output[0].code };
}

test("collects literal names and reports unresolved children at their authored position", async () => {
  const { warnings, output } = await buildFixture(
    code.tsx`
      import { MdSymbol } from "#/shared/components/symbol";

      // A non-ASCII comment – with an emoji 🎹 – must not shift reported positions.
      export const url = "${symbolsUrl}";

      export function Example({ mode, icon }: { mode: string; icon: string }) {
        return (
          <>
            <MdSymbol>literal_icon</MdSymbol>
            <MdSymbol>{mode === "a" ? "first_icon" : "second_icon"}</MdSymbol>
            <MdSymbol registered>{icon}</MdSymbol>
            <MdSymbol>{icon}</MdSymbol>
          </>
        );
      }
    `,
  );

  expect(warnings).toHaveLength(1);
  expect(warnings[0]?.loc).toMatchObject({ line: 12, column: 16 });
  expect(warnings[0]?.message).toContain("example.tsx:12:17:");
  expect(output).toContain(`&icon_names=first_icon,literal_icon,registered_icon,second_icon`);
});
