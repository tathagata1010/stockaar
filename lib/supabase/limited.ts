/** The database's client puts no limit on its requests, so one that got no answer held a page open for minutes. */
export const withLimit = (ms: number): typeof fetch => (input, init) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(ms) });

export const limited = { fetch: withLimit(15_000) };
