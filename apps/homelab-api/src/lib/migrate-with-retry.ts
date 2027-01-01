const INITIAL_DELAY_MS = 1000;
const MAX_DELAY_MS = 30_000;

/** Runs `migrate` until it succeeds, doubling the wait between attempts up to 30s. */
export async function migrateWithRetry(
  migrate: () => Promise<void>,
  wait: (ms: number) => Promise<void> = (ms) =>
    new Promise((resolve) => setTimeout(resolve, ms)),
): Promise<void> {
  let delay = INITIAL_DELAY_MS;

  for (;;) {
    try {
      await migrate();
      return;
    } catch (err) {
      console.error(
        `❌ Database migration failed, retrying in ${delay / 1000}s:`,
        err,
      );
      await wait(delay);
      delay = Math.min(delay * 2, MAX_DELAY_MS);
    }
  }
}
