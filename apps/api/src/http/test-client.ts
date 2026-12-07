import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import type { Express, Request, Response } from 'express';

export interface TestHttpRequest {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS';
  path: string;
  headers?: Record<string, string>;
  body?: unknown;
  ip?: string;
}

export interface TestHttpResponse<T = unknown> {
  status: number;
  headers: Record<string, string>;
  text: string;
  json: T;
}

export async function invokeExpressApp<T = unknown>(
  app: Express,
  request: TestHttpRequest
): Promise<TestHttpResponse<T>> {
  const method = request.method ?? 'GET';
  const rawBody =
    request.body === undefined
      ? undefined
      : typeof request.body === 'string'
        ? request.body
        : JSON.stringify(request.body);

  const socket = new Socket();
  Object.defineProperty(socket, 'remoteAddress', {
    value: request.ip ?? '127.0.0.1',
    configurable: true,
  });

  const req = new IncomingMessage(socket);
  req.method = method;
  req.url = request.path;
  req.headers = {
    host: 'localhost',
    ...(rawBody !== undefined
      ? {
          'content-type': 'application/json',
          'content-length': String(Buffer.byteLength(rawBody)),
        }
      : {}),
  };

  if (request.headers) {
    for (const [key, val] of Object.entries(request.headers)) {
      req.headers[key.toLowerCase()] = val;
    }
  }

  const chunks: Buffer[] = [];
  let statusCode = 200;
  const responseHeaders: Record<string, string> = {};

  const res = new ServerResponse(req);
  const originalWriteHead = res.writeHead.bind(res);
  res.writeHead = ((status: number, ...args: unknown[]) => {
    statusCode = status;
    return originalWriteHead(status, ...(args as []));
  }) as typeof res.writeHead;

  const originalWrite = res.write.bind(res);
  res.write = ((chunk: unknown, ...args: unknown[]) => {
    if (chunk) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
    }
    return originalWrite(chunk as string, ...(args as []));
  }) as typeof res.write;

  return await new Promise<TestHttpResponse<T>>((resolve, reject) => {
    const originalEnd = res.end.bind(res);
    res.end = ((chunk?: unknown, ...args: unknown[]) => {
      if (chunk && typeof chunk !== 'function') {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      statusCode = res.statusCode;
      const rawHeaders = res.getHeaders();
      for (const [k, v] of Object.entries(rawHeaders)) {
        if (v !== undefined) {
          responseHeaders[k.toLowerCase()] = Array.isArray(v) ? v.join(', ') : String(v);
        }
      }
      const text = Buffer.concat(chunks).toString('utf8');
      let parsed: unknown = text;
      if (text.length > 0 && (responseHeaders['content-type']?.includes('json') || text.startsWith('{') || text.startsWith('['))) {
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = text;
        }
      }
      originalEnd(chunk as string, ...(args as []));
      resolve({
        status: statusCode,
        headers: responseHeaders,
        text,
        json: parsed as T,
      });
      return res;
    }) as typeof res.end;

    res.on('error', reject);
    app(req as unknown as Request, res as unknown as Response, (err?: unknown) => {
      if (err) reject(err);
    });

    queueMicrotask(() => {
      if (rawBody !== undefined) {
        req.push(Buffer.from(rawBody));
      }
      req.push(null);
    });
  });
}
