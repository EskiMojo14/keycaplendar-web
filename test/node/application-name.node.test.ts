import * as childProcess from "node:child_process";
import * as nodeUrl from "node:url";

import { expect, it } from "vite-plus/test";

const repositoryRoot = nodeUrl.fileURLToPath(new URL("../..", import.meta.url));

const applicationName = "KeycapLendar";

/** Lowercase and uppercase forms are identifiers, such as domains and environment variables. */
const isIdentifier = (match: string) =>
  match === match.toLowerCase() || match === match.toUpperCase();

it(`spells the application name as ${applicationName} in tracked files`, () => {
  const output = childProcess.spawnSync(
    "git",
    ["grep", "--no-color", "-I", "-n", "-o", "-i", applicationName, "--", ":!pnpm-lock.yaml"],
    { cwd: repositoryRoot, encoding: "utf8" },
  );
  // git grep exits with 1 when nothing matches.
  expect({ status: output.status, stderr: output.stderr }).toEqual({
    status: expect.any(Number),
    stderr: "",
  });
  expect(output.status).toBeLessThanOrEqual(1);

  const misspellings = output.stdout
    .split("\n")
    .filter(Boolean)
    .filter((line) => {
      const match = line.slice(line.lastIndexOf(":") + 1);
      return match !== applicationName && !isIdentifier(match);
    });

  expect(misspellings).toEqual([]);
});
