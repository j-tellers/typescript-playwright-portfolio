import { errors, type APIRequestContext, type APIResponse } from '@playwright/test';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  params?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  body?: unknown;
  form?: Record<string, string>;
  throwOnError?: boolean; // crucial for negative QA tests
}

export type EndpointRequestOptions = Omit<RequestOptions, 'body' | 'form'>;

export interface HttpResult<T> {
  status: number;
  headers: Record<string, string>;
  body: T | string;
}

function safeErrorCause(error: unknown): Error {
  if (!(error instanceof Error)) {
    return new Error('Original error was not an Error object');
  }

  const type = /^[A-Za-z][A-Za-z0-9]*Error$/.test(error.name) ? error.name : 'Error';
  const code = 'code' in error && typeof error.code === 'string' && /^E[A-Z][A-Z0-9_]{0,30}$/.test(error.code)
    ? ` (${error.code})`
    : '';
  return new Error(`Original error type: ${type}${code}`);
}

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly method: HttpMethod,
    public readonly endpoint: string,
  ) {
    super(`${method} ${endpoint} failed with HTTP ${status}`);
    this.name = 'HttpError';
  }
}

export class HttpRequestError extends Error {
  public readonly code?: 'ECONNRESET';

  constructor(
    public readonly method: HttpMethod,
    public readonly endpoint: string,
    public readonly reason: 'invalid-url' | 'timeout' | 'network' | 'response',
    public readonly status?: number,
    timeoutMs?: number,
    cause?: unknown,
  ) {
    const detail =
      reason === 'invalid-url'
        ? 'has an invalid URL'
        : reason === 'timeout'
          ? `timed out${timeoutMs === undefined ? '' : ` after ${timeoutMs} ms`}`
          : reason === 'network'
            ? 'failed to complete the request'
            : 'failed to read the response';
    super(
      `${method} ${endpoint} ${detail}${status === undefined ? '' : ` (HTTP ${status})`}`,
      cause === undefined ? undefined : { cause: safeErrorCause(cause) },
    );
    this.name = 'HttpRequestError';
    if (
      reason === 'network' && cause instanceof Error &&
      (('code' in cause && cause.code === 'ECONNRESET') || /\bECONNRESET\b/.test(cause.message))
    ) {
      this.code = 'ECONNRESET';
    }
  }
}

export class HttpResponseParseError extends Error {
  constructor(
    public readonly status: number,
    public readonly method: HttpMethod,
    public readonly endpoint: string,
    cause?: unknown,
  ) {
    super(
      `${method} ${endpoint} returned invalid JSON (HTTP ${status})`,
      cause === undefined ? undefined : { cause: safeErrorCause(cause) },
    );
    this.name = 'HttpResponseParseError';
  }
}

export class HttpClient {
  private readonly defaultHeaders: Headers;

  constructor(
    private readonly requestContext: APIRequestContext,
    private readonly baseUrl: string,
    private readonly defaultTimeoutMs = 10_000,
    headers: Record<string, string> = { Accept: 'application/json' },
  ) {
    this.defaultHeaders = new Headers(headers);
  }

  async request<T>(method: HttpMethod, path: string, opts: RequestOptions = {}): Promise<HttpResult<T>> {
    let url: URL;
    try {
      url = new URL(path, this.baseUrl);
    } catch (error) {
      throw new HttpRequestError(method, '[invalid URL]', 'invalid-url', undefined, undefined, error);
    }
    const endpoint = url.pathname;
    for (const [k, v] of Object.entries(opts.params ?? {})) {
      if (v !== undefined) url.searchParams.set(k, String(v));
    }

    const headers = new Headers(this.defaultHeaders);
    for (const [k, v] of Object.entries(opts.headers ?? {})) {
      headers.set(k, v);
    }

    if (opts.body !== undefined && opts.form !== undefined) {
      throw new Error('A request cannot contain both a JSON body and form fields.');
    }

    let data: string | undefined;
    if (opts.body !== undefined) {
      headers.set('Content-Type', 'application/json');
      data = JSON.stringify(opts.body);
    }

    let res: APIResponse;
    try {
      res = await this.requestContext.fetch(url.toString(), {
        method,
        headers: Object.fromEntries(headers.entries()),
        data,
        form: opts.form,
        timeout: this.defaultTimeoutMs,
        failOnStatusCode: false,
      });
    } catch (error) {
      throw new HttpRequestError(
        method,
        endpoint,
        error instanceof errors.TimeoutError ? 'timeout' : 'network',
        undefined,
        this.defaultTimeoutMs,
        error,
      );
    }

    let raw: string;
    try {
      raw = await res.text();
    } catch (error) {
      throw new HttpRequestError(method, endpoint, 'response', res.status(), undefined, error);
    }
    if (!res.ok() && (opts.throwOnError ?? true)) {
      throw new HttpError(res.status(), method, endpoint);
    }

    const responseHeaders = res.headers();
    const contentType = (responseHeaders['content-type'] ?? '').toLowerCase();
    const isJson = contentType.includes('application/json');
    let parsed: unknown = raw;
    if (isJson && raw.length > 0) {
      try {
        parsed = JSON.parse(raw);
      } catch (error) {
        if (res.ok()) {
          throw new HttpResponseParseError(res.status(), method, endpoint, error);
        }
      }
    }

    return {
      status: res.status(),
      headers: responseHeaders,
      body: parsed as T | string,
    };
  }

  get<T>(path: string, opts?: EndpointRequestOptions) {
    return this.request<T>('GET', path, opts);
  }

  post<T>(path: string, body?: unknown, opts?: EndpointRequestOptions) {
    return this.request<T>('POST', path, { ...opts, body });
  }

  put<T>(path: string, body?: unknown, opts?: EndpointRequestOptions) {
    return this.request<T>('PUT', path, { ...opts, body });
  }

  patch<T>(path: string, body?: unknown, opts?: EndpointRequestOptions) {
    return this.request<T>('PATCH', path, { ...opts, body });
  }

  delete<T>(path: string, opts?: EndpointRequestOptions) {
    return this.request<T>('DELETE', path, opts);
  }
}