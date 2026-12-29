const MAX_RETRIES = 3;

// For reads only: a status check or a result download. The generation goes on
// at the provider while one read fails, so no answer or a 5xx is asked again.
// Never wrap a submit in this: it could start a second generation.
export async function retryRead(read, wait) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await read();
    } catch (error) {
      const transient = error?.name !== "AbortError" && (!error?.status || error.status >= 500);
      if (!transient || attempt > MAX_RETRIES) throw error;
      await wait(attempt);
    }
  }
}
