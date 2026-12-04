export class TimeoutError extends Error {
  constructor(ms) {
    super(`No response within ${ms} ms`);
    this.name = "TimeoutError";
    this.code = "AI_TIMEOUT";
  }
}

// Wraps an async iterable (like a streaming AI reply) so that waiting for the NEXT piece
// may take at most `ms` milliseconds. If the AI goes silent, we throw instead of hanging forever.
export async function* withIdleTimeout(iterable, ms) {
  const iterator = iterable[Symbol.asyncIterator]();

  try {
    while (true) {
      let timer;
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new TimeoutError(ms)), ms);
      });

      let step;
      try {
        step = await Promise.race([iterator.next(), timeout]);
      } finally {
        clearTimeout(timer);
      }

      if (step.done) return;
      yield step.value;
    }
  } finally {
    // Try to close the underlying stream. Not awaited: if the stream is stuck, awaiting would hang too.
    try {
      Promise.resolve(iterator.return?.()).catch(() => {});
    } catch {
      // ignore
    }
  }
}
