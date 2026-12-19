/**
 * A deterministic HTTP service that runs in the page, so the examples need no
 * backend. Pass `api.fetch` to `createHttp({ fetch })`.
 */
export interface Call {
  params: Record<string, string>;
  query: URLSearchParams;
  body: any;
  request: Request;
}

export interface MockApi {
  fetch(request: Request): Promise<Response>;
  /** Every request received, such as "GET /api/products?q=mug". */
  readonly requests: string[];
  /** Delays requests whose description contains `match`. */
  delay(match: string, milliseconds: number): void;
  /** Makes the next matching requests fail. */
  fail(match: string, status: number, times?: number): void;
}

/** Handlers by "METHOD /path/:param". They return JSON data, or a Response for other outcomes. */
export function createMockApi(handlers: Record<string, (call: Call) => unknown>): MockApi {
  const delays: { match: string; milliseconds: number }[] = [];
  const failures: { match: string; status: number; times: number }[] = [];
  const requests: string[] = [];

  return {
    requests,
    delay: (match, milliseconds) => void delays.unshift({ match, milliseconds }),
    fail: (match, status, times = 1) => void failures.push({ match, status, times }),
    async fetch(request) {
      const url = new URL(request.url);
      const description = `${request.method} ${url.pathname}${url.search}`;
      requests.push(description);
      const { milliseconds } = delays.find(({ match }) => description.includes(match)) ?? { milliseconds: 60 };
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, milliseconds);
        request.signal.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(request.signal.reason);
        });
      });
      const failure = failures.find(({ match, times }) => times > 0 && description.includes(match));
      if (failure) {
        failure.times--;
        return Response.json({ message: "Simulated failure" }, { status: failure.status });
      }
      const text = await request.text();
      for (const [route, handler] of Object.entries(handlers)) {
        const pattern = new RegExp(`^${route.replace(/:(\w+)/g, "(?<$1>[^/]+)")}$`);
        const match = pattern.exec(`${request.method} ${url.pathname}`);
        if (!match) continue;
        const result = handler({ params: { ...match.groups }, query: url.searchParams, body: text && JSON.parse(text), request });
        return result instanceof Response ? result : Response.json(result);
      }
      return Response.json({ message: "Unknown endpoint" }, { status: 404 });
    },
  };
}
