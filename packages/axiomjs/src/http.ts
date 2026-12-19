import { isObject, isPlain } from "./reactive.js";

type QueryValue = string | number | boolean | null | undefined;

export interface HttpOptions {
  /** Prefix for every path, such as "/api" or "https://api.example.com". */
  base?: string;
  /** Headers for every request. Use a function for values that change, such as a token. */
  headers?: HeadersInit | (() => HeadersInit);
  /** Sees every request before it is sent, and may return a replacement. */
  onRequest?: (request: Request) => Request | void | Promise<Request | void>;
  /** Sees every response, successful or not. Clone it before reading the body. */
  onResponse?: (response: Response, request: Request) => void | Promise<void>;
  /** Sees every failure except cancellation. */
  onError?: (error: HttpError) => void;
  /** Sends the request. Replace it in tests. */
  fetch?: (request: Request) => Promise<Response>;
}

export interface RequestOptions<T> extends Omit<RequestInit, "method" | "body"> {
  /** Query parameters. Null and undefined values are left out. */
  query?: Record<string, QueryValue | readonly QueryValue[]>;
  /** How to read the response. The default is JSON; an empty body gives undefined. */
  as?: "json" | "text" | "blob" | "response";
  /** Checks and converts the decoded body. Throw to report an invalid payload. */
  parse?: (body: unknown) => T;
}

export type HttpErrorKind = "network" | "status" | "decode";

/** A request that did not produce a usable result. Cancellation is reported as the platform's AbortError instead. */
export class HttpError extends Error {
  override readonly name = "HttpError";
  /** The decoded body of an unsuccessful response. Not enumerable, so logging the error does not expose it. */
  declare readonly data: unknown;

  constructor(
    readonly kind: HttpErrorKind,
    readonly method: string,
    /** Without the query string, which may hold personal data. */
    readonly url: string,
    /** The HTTP status, or 0 when there was no response. */
    readonly status: number,
    data?: unknown,
    cause?: unknown,
  ) {
    const problem = kind === "network" ? "could not reach the server" : kind === "decode" ? "returned an invalid body" : `failed with status ${status}`;
    super(`${method} ${url} ${problem}`, { cause });
    Object.defineProperty(this, "data", { value: data });
  }
}

export interface Http {
  get<T>(path: string, options?: RequestOptions<T>): Promise<T>;
  delete<T = void>(path: string, options?: RequestOptions<T>): Promise<T>;
  post<T = void>(path: string, body?: unknown, options?: RequestOptions<T>): Promise<T>;
  put<T = void>(path: string, body?: unknown, options?: RequestOptions<T>): Promise<T>;
  patch<T = void>(path: string, body?: unknown, options?: RequestOptions<T>): Promise<T>;
}

/**
 * Creates an HTTP client: `fetch` with JSON, query parameters, shared settings,
 * and errors for unsuccessful responses. Requests are never repeated automatically.
 */
export function createHttp(settings: HttpOptions = {}): Http {
  const send = async <T>(method: string, path: string, body: unknown, options: RequestOptions<T> = {}): Promise<T> => {
    const { query, as = "json", parse, headers, ...init } = options;
    const url = new URL((settings.base ?? "") + path, globalThis.location?.href);
    for (const [name, value] of Object.entries(query ?? {})) {
      for (const each of [value].flat()) if (each !== null && each !== undefined) url.searchParams.append(name, String(each));
    }
    const merged = new Headers(typeof settings.headers === "function" ? settings.headers() : settings.headers);
    new Headers(headers).forEach((value, name) => merged.set(name, value));
    const json = isObject(body) && isPlain(body);
    if (json && !merged.has("content-type")) merged.set("content-type", "application/json");
    if (as === "json" && !merged.has("accept")) merged.set("accept", "application/json");
    let request = new Request(url, { ...init, method, headers: merged, body: json ? JSON.stringify(body) : (body as BodyInit | undefined) ?? null });
    request = (await settings.onRequest?.(request)) ?? request;

    const { signal } = request;
    const fail = (kind: HttpErrorKind, status: number, data?: unknown, cause?: unknown): HttpError => {
      const error = new HttpError(kind, method, url.origin + url.pathname, status, data, cause);
      settings.onError?.(error);
      return error;
    };

    let response: Response;
    try {
      response = await (settings.fetch ?? fetch)(request);
    } catch (cause) {
      if (signal.aborted) throw signal.reason;
      throw fail("network", 0, undefined, cause);
    }
    await settings.onResponse?.(response, request);
    const { status } = response;
    if (response.ok && as === "response") return response as T;
    let text: string;
    try {
      if (response.ok && as === "blob") return (await response.blob()) as T;
      text = await response.text();
    } catch (cause) {
      if (signal.aborted) throw signal.reason;
      throw fail("network", status, undefined, cause);
    }
    let data: unknown = text;
    let invalid: unknown;
    if (!response.ok || as === "json") {
      try {
        data = text ? JSON.parse(text) : undefined;
      } catch (cause) {
        invalid = cause;
      }
    }
    if (!response.ok) throw fail("status", status, data);
    if (invalid) throw fail("decode", status, undefined, invalid);
    if (!parse) return data as T;
    try {
      return parse(data);
    } catch (cause) {
      throw fail("decode", status, undefined, cause);
    }
  };

  return {
    get: (path, options) => send("GET", path, undefined, options),
    delete: (path, options) => send("DELETE", path, undefined, options),
    post: (path, body, options) => send("POST", path, body, options),
    put: (path, body, options) => send("PUT", path, body, options),
    patch: (path, body, options) => send("PATCH", path, body, options),
  };
}
