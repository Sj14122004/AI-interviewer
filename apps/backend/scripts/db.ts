// Database backup, restore and check. Uses PostgreSQL's own pg_dump and
// pg_restore, which must be installed at the same major version as the
// server or newer (set PG_BIN to their folder if they aren't on PATH).
//
//   bun run db:backup                      writes backups/<time>.dump
//   bun run db:restore <file> <target-url> loads a backup into an EMPTY database
//   bun run db:verify <source-url> <target-url>   compares row counts
//
// The backup reads DATABASE_URL_UNPOOLED, or DATABASE_URL. A restore never
// writes to DATABASE_URL: it needs the target spelled out, and refuses a
// target that already has tables, so it can't overwrite live data.

import { mkdirSync } from "fs";
import path from "path";
import { Client } from "pg";

const WINDOWS_PG = "C:/Program Files/PostgreSQL/17/bin";
const bin = (name: string) => {
  const dir = process.env.PG_BIN ?? (process.platform === "win32" ? WINDOWS_PG : "");
  return dir ? path.join(dir, process.platform === "win32" ? `${name}.exe` : name) : name;
};

async function run(cmd: string[]) {
  const proc = Bun.spawn(cmd, { stdout: "inherit", stderr: "inherit" });
  const code = await proc.exited;
  if (code !== 0) throw new Error(`${path.basename(cmd[0]!)} stopped with code ${code}`);
}

// Never prints the password in a URL.
const hide = (url: string) => url.replace(/\/\/([^:@/]+):[^@]+@/, "//$1:***@");

async function tableCounts(url: string) {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    const { rows } = await client.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`
    );
    const counts: Record<string, number> = {};
    for (const { table_name } of rows) {
      const result = await client.query(`SELECT count(*)::int AS n FROM "${table_name.replace(/"/g, '""')}"`);
      counts[table_name] = result.rows[0].n;
    }
    return counts;
  } finally {
    await client.end();
  }
}

async function backup() {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) throw new Error("Set DATABASE_URL (or DATABASE_URL_UNPOOLED) first.");
  const dir = path.resolve(process.env.BACKUP_DIR ?? "backups");
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, "-")}.dump`);
  console.log(`Backing up ${hide(url)} to ${file}`);
  await run([bin("pg_dump"), "--format=custom", "--no-owner", "--no-acl", `--file=${file}`, `--dbname=${url}`]);
  console.log("Backup finished. It holds personal data: keep it private.");
}

async function restore(file?: string, target?: string) {
  if (!file || !target) throw new Error("Usage: bun run db:restore <backup-file> <target-database-url>");
  if (target === process.env.DATABASE_URL || target === process.env.DATABASE_URL_UNPOOLED) {
    throw new Error("The target is the database in DATABASE_URL. Restore into a new, empty database instead.");
  }
  const existing = Object.keys(await tableCounts(target));
  if (existing.length > 0) {
    throw new Error(`The target already has ${existing.length} tables. Restore only into an empty database.`);
  }
  console.log(`Restoring ${file} into ${hide(target)}`);
  await run([bin("pg_restore"), "--no-owner", "--no-acl", "--exit-on-error", `--dbname=${target}`, file]);
  console.log("Restore finished. Check it with: bun run db:verify <source-url> <target-url>");
}

async function verify(source?: string, target?: string) {
  if (!source || !target) throw new Error("Usage: bun run db:verify <source-url> <target-url>");
  const [a, b] = await Promise.all([tableCounts(source), tableCounts(target)]);
  let same = true;
  for (const table of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const ok = a[table] === b[table];
    if (!ok) same = false;
    console.log(`${ok ? "same" : "DIFFERENT"}  ${table}: ${a[table] ?? "missing"} -> ${b[table] ?? "missing"}`);
  }
  console.log(same ? "Every table has the same number of rows." : "The databases differ.");
  if (!same) process.exitCode = 1;
}

const [command, ...args] = process.argv.slice(2);
const commands: Record<string, (...a: string[]) => Promise<void>> = { backup, restore, verify };
const chosen = command ? commands[command] : undefined;
if (!chosen) {
  console.error("Commands: backup | restore <file> <target-url> | verify <source-url> <target-url>");
  process.exit(1);
}
chosen(...args).catch((error) => {
  console.error(error.message);
  process.exit(1);
});
