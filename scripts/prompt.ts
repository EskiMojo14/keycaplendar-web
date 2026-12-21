import * as readline from "node:readline/promises";
import * as stream from "node:stream";

/**
 * Reads an environment variable, or asks for it at a terminal. A secret is
 * read without echoing it.
 */
export async function readEnvOrAsk(name: string, { secret }: { secret: boolean }) {
  // Tooling may read the process environment directly; see AGENTS.md.
  const value = process.env[name];
  if (value) return value;
  if (!process.stdin.isTTY) {
    throw new Error(`Set ${name}, or run this at a terminal to be asked for it.`);
  }
  process.stdout.write(`${name}${secret ? " (hidden)" : ""}: `);
  // A terminal interface echoes what is typed to its output, so a muted
  // output hides a secret.
  const output = secret
    ? new stream.Writable({ write: (_chunk, _encoding, callback) => callback() })
    : process.stdout;
  const prompt = readline.createInterface({ input: process.stdin, output, terminal: true });
  try {
    const answer = (await prompt.question("")).trim();
    if (!answer) throw new Error(`${name} is required.`);
    return answer;
  } finally {
    prompt.close();
    if (secret) process.stdout.write("\n");
  }
}
