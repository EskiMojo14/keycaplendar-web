import * as childProcess from "node:child_process";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import * as stream from "node:stream";
import * as streamPromises from "node:stream/promises";
import * as util from "node:util";

const usage = `Usage: vpx ./scripts/decrypt-backup.ts (--run <id> | --file <path>) [--output <dir>]

Decrypts a production backup made by the Import legacy data workflow into a
new directory, giving backup/schema.sql and backup/data.sql.

  --run <id>      Download the backup from this workflow run with the GitHub CLI.
  --file <path>   Decrypt an already downloaded production-backup.tar.gz.gpg.
  --output <dir>  Where to unpack it; must not exist yet. Defaults to
                  production-backup-<run ID or file name>.

gpg asks for the passphrase. To supply it without a prompt, set
BACKUP_PASSPHRASE in the environment.`;

const { values: options } = util.parseArgs({
  options: {
    run: { type: "string" },
    file: { type: "string" },
    output: { type: "string" },
    help: { type: "boolean", default: false },
  },
  strict: true,
});

if (options.help) {
  console.log(usage);
  process.exit(0);
}
if ((options.run === undefined) === (options.file === undefined)) {
  throw new Error(`Give either --run or --file.\n\n${usage}`);
}
if (options.run !== undefined && !/^\d+$/.test(options.run)) {
  throw new Error(`--run must be a workflow run ID, such as 1234567890.\n\n${usage}`);
}

const output = path.resolve(
  options.output ??
    `production-backup-${options.run ?? path.basename(options.file!, ".tar.gz.gpg")}`,
);
if (await fs.stat(output).catch(() => undefined)) {
  throw new Error(`${output} already exists; choose another --output.`);
}

await using downloads = await fs.mkdtempDisposable(path.join(os.tmpdir(), "backup-"));
let encrypted = options.file === undefined ? undefined : path.resolve(options.file);
if (options.run !== undefined) {
  console.log(`Downloading the backup from run ${options.run}…`);
  await util.promisify(childProcess.execFile)("gh", [
    "run",
    "download",
    options.run,
    "--name",
    `production-backup-${options.run}`,
    "--dir",
    downloads.path,
  ]);
  encrypted = path.join(downloads.path, "production-backup.tar.gz.gpg");
}

await fs.mkdir(output, { recursive: true });
// Tooling may read the process environment directly; see AGENTS.md.
const passphrase = process.env.BACKUP_PASSPHRASE;
const gpg = childProcess.spawn(
  "gpg",
  [
    "--no-symkey-cache",
    ...(passphrase === undefined
      ? []
      : ["--batch", "--pinentry-mode", "loopback", "--passphrase-fd", "3"]),
    "--decrypt",
    encrypted!,
  ],
  { stdio: ["inherit", "pipe", "inherit", "pipe"] },
);
const passphraseInput = gpg.stdio[3];
if (passphrase !== undefined && passphraseInput instanceof stream.Writable) {
  passphraseInput.end(`${passphrase}\n`);
}
const tar = childProcess.spawn("tar", ["-xz", "-C", output], {
  stdio: ["pipe", "inherit", "inherit"],
});

function exited(child: childProcess.ChildProcess, name: string) {
  return new Promise<void>((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code) =>
      code === 0 ? resolve() : reject(new Error(`${name} exited with code ${code}.`)),
    );
  });
}

try {
  await Promise.all([
    streamPromises.pipeline(gpg.stdout!, tar.stdin),
    exited(gpg, "gpg"),
    exited(tar, "tar"),
  ]);
} catch (error) {
  await fs.rm(output, { recursive: true, force: true });
  throw error;
}
console.log(`Decrypted the backup to ${path.join(output, "backup")}.`);
