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
  const label = `${name}${secret ? " (hidden)" : ""}: `;
  // A terminal interface echoes what is typed to its output and redraws its
  // prompt there, so a secret's label goes straight to stdout and the
  // interface writes to a muted output.
  if (secret) process.stdout.write(label);
  const output = secret
    ? new stream.Writable({ write: (_chunk, _encoding, callback) => callback() })
    : process.stdout;
  const prompt = readline.createInterface({ input: process.stdin, output, terminal: true });
  try {
    const answer = (await prompt.question(secret ? "" : label)).trim();
    if (!answer) throw new Error(`${name} is required.`);
    return answer;
  } finally {
    prompt.close();
    if (secret) process.stdout.write("\n");
  }
}
