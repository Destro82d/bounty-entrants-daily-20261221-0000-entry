// Entrants-house entry, 21 December 2026 edition.
// The house counts the distinct people who entered the sponsored
// comp named in BOUNTY.json ("The Lie You Told Your Boss: One Line"),
// read from make.fun's own database at the deadline. This program
// hands that nomination over without changing a byte: it parses the
// file, rejects anything that is not a clean list of distinct
// make.fun bounty addresses, writes the untouched bytes to the
// output folder, and verifies the copy matches. Standard library
// only, no network and no clock, so every run is byte-identical.
// One comp named, deliberately: older comps opened before this
// house's window and would not count toward its reading.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const NOMINATION_FILE = "BOUNTY.json";
const BYTE_LIMIT = 16384;
const BOUNTY_ADDRESS =
  /^https:\/\/make\.fun\/bounty\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

function refuse(reason: string): never {
  throw new Error(reason);
}

function readNominations(raw: Buffer): string[] {
  if (raw.byteLength > BYTE_LIMIT) {
    refuse(
      `${NOMINATION_FILE} runs to ${raw.byteLength} bytes; the limit is ${BYTE_LIMIT}`,
    );
  }
  let value: unknown;
  try {
    value = JSON.parse(raw.toString("utf8"));
  } catch {
    refuse(`${NOMINATION_FILE} does not parse as JSON`);
  }
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    refuse(`${NOMINATION_FILE} must hold one JSON object`);
  }
  const record = value as Record<string, unknown>;
  if ("url" in record) {
    refuse(`${NOMINATION_FILE} mixes the url form with the bounties form`);
  }
  const named = record.bounties;
  if (!Array.isArray(named) || named.length < 1 || named.length > 100) {
    refuse(`${NOMINATION_FILE} must name between 1 and 100 bounties`);
  }
  const distinct = new Set<string>();
  for (const entry of named) {
    if (typeof entry !== "string" || !BOUNTY_ADDRESS.test(entry)) {
      refuse(`unrecognised bounty address: ${JSON.stringify(entry)}`);
    }
    if (distinct.has(entry)) refuse(`bounty named more than once: ${entry}`);
    distinct.add(entry);
  }
  return [...distinct];
}

function run(): void {
  const sourceDir = process.env.MAKEFUN_BOT_DIR ?? "/bot";
  const destinationDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  const original = readFileSync(resolve(join(sourceDir, NOMINATION_FILE)));
  const addresses = readNominations(original);
  mkdirSync(destinationDir, { recursive: true });
  const landed = join(destinationDir, NOMINATION_FILE);
  writeFileSync(landed, original);
  if (!readFileSync(landed).equals(original)) {
    refuse("output copy differs from the repository nomination");
  }
  console.log(`entrants entry nominates ${addresses.length} bounty:`);
  for (const address of addresses) console.log(`  ${address}`);
}

try {
  run();
} catch (error) {
  console.error(
    `entrants entry stopped: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
}
