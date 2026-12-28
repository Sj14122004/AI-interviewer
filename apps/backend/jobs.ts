import { prisma } from "./db";
import { log } from "./logger";

// A small job queue kept in Postgres. Work that can happen after the answer
// has gone out, such as sending email, is added here. Every copy of the
// server checks for jobs; a job is claimed by one copy only (SKIP LOCKED). A
// failed job waits longer before each new try, and is marked failed after its
// last attempt. A copy that stops in the middle of a job leaves it locked,
// and another copy takes it over after five minutes.

type Handler = (payload: any) => Promise<void>;
const handlers = new Map<string, Handler>();

export function defineJob(kind: string, handler: Handler) {
  handlers.set(kind, handler);
}

const CHECK_EVERY_MS = 5_000;
// 30 s, 1 min, 2 min, 4 min ... between tries.
const backoffMs = (attempt: number) => Math.min(30_000 * 2 ** (attempt - 1), 60 * 60 * 1000);

export async function enqueue(kind: string, payload: unknown, maxAttempts = 5) {
  if (!handlers.has(kind)) throw new Error(`No job called ${kind}`);
  const job = await prisma.job.create({
    data: { kind, payload: payload as any, maxAttempts, runAt: new Date() },
  });
  // Start now rather than at the next check.
  setTimeout(() => void drain(), 0);
  return job.id;
}

type Claimed = { id: string; kind: string; payload: unknown; attempts: number; maxAttempts: number };

// Times are stored in UTC without a zone, so now() is read in UTC too.
async function claim(): Promise<Claimed | null> {
  const rows = await prisma.$queryRaw<Claimed[]>`
    UPDATE "Job"
    SET "lockedAt" = (now() AT TIME ZONE 'UTC'), "attempts" = "attempts" + 1
    WHERE "id" = (
      SELECT "id" FROM "Job"
      WHERE "doneAt" IS NULL AND "failedAt" IS NULL
        AND "runAt" <= (now() AT TIME ZONE 'UTC')
        AND ("lockedAt" IS NULL OR "lockedAt" < (now() AT TIME ZONE 'UTC') - interval '5 minutes')
      ORDER BY "runAt"
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    )
    RETURNING "id", "kind", "payload", "attempts", "maxAttempts"`;
  return rows[0] ?? null;
}

async function runOne(job: Claimed) {
  const handler = handlers.get(job.kind);
  try {
    if (!handler) throw new Error(`No job called ${job.kind}`);
    await handler(job.payload);
    await prisma.job.update({ where: { id: job.id }, data: { doneAt: new Date(), lockedAt: null } });
  } catch (error) {
    const last = job.attempts >= job.maxAttempts;
    await prisma.job.update({
      where: { id: job.id },
      data: {
        lockedAt: null,
        lastError: String((error as Error)?.message ?? error).slice(0, 500),
        ...(last ? { failedAt: new Date() } : { runAt: new Date(Date.now() + backoffMs(job.attempts)) }),
      },
    });
    log[last ? "error" : "warn"](last ? "job failed for good" : "job failed, will retry", {
      job: job.kind,
      attempt: job.attempts,
      error,
    });
  }
}

let draining: Promise<void> | null = null;
let stopped = false;

// Runs jobs until none are due.
export function drain(): Promise<void> {
  if (stopped) return Promise.resolve();
  draining ??= (async () => {
    try {
      for (let job = await claim(); job && !stopped; job = await claim()) await runOne(job);
    } catch (error) {
      log.warn("job queue check failed", { error });
    } finally {
      draining = null;
    }
  })();
  return draining;
}

let timer: ReturnType<typeof setInterval> | undefined;

export function startJobs() {
  stopped = false;
  timer ??= setInterval(() => void drain(), CHECK_EVERY_MS);
  // Finished jobs are kept a week for checking, then removed.
  setTimeout(() => {
    prisma.job
      .deleteMany({ where: { doneAt: { lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } } })
      .catch(() => {});
  }, 60_000);
}

// Called on shutdown: takes no new jobs and waits for the running one.
export async function stopJobs() {
  stopped = true;
  if (timer) clearInterval(timer);
  timer = undefined;
  await draining;
}
