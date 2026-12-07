/** Bounds dashboard reads so a stalled API cannot leave a view loading forever. */
export async function fetchDashboard(input: RequestInfo | URL, init: RequestInit = {}) {
  if (init.method && init.method.toUpperCase() !== "GET") return fetch(input, init);

  const controller = new AbortController();
  const forwardAbort = () => controller.abort();
  if (init.signal?.aborted) forwardAbort();
  else init.signal?.addEventListener("abort", forwardAbort, { once: true });
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 20_000);

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    if (timedOut && !init.signal?.aborted) {
      throw new Error("Service did not respond. Please retry.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    init.signal?.removeEventListener("abort", forwardAbort);
  }
}
