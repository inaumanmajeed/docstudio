import { run } from './main.js';

const running = await run(process.env, (line) => {
  process.stdout.write(`${line}\n`);
});

if (running === undefined) {
  process.exitCode = 1;
} else {
  const shutdown = (): void => {
    running
      .stop()
      .catch(() => undefined)
      .finally(() => {
        process.exit(0);
      });
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}
