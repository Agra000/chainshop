import http from "node:http";
import https from "node:https";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_BACKEND_URL = "https://localhost:7095/api";

function getBackendBaseUrl() {
  return (process.env.BACKEND_API_URL || DEFAULT_BACKEND_URL).replace(/\/$/, "");
}

function forwardToBackend(targetUrl, method, headers, bodyBuffer) {
  return new Promise((resolve, reject) => {
    const isHttps = targetUrl.protocol === "https:";
    const isLocalDev =
      process.env.NODE_ENV !== "production" &&
      (targetUrl.hostname === "localhost" || targetUrl.hostname === "127.0.0.1");

    const transport = isHttps ? https : http;
    const req = transport.request(
      {
        protocol: targetUrl.protocol,
        hostname: targetUrl.hostname,
        port: targetUrl.port || (isHttps ? 443 : 80),
        path: `${targetUrl.pathname}${targetUrl.search}`,
        method,
        headers,
        // Izinkan dev self-signed SSL certificate ASP.NET khusus untuk localhost di mode dev
        ...(isHttps && isLocalDev ? { rejectUnauthorized: false } : {}),
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          resolve({
            status: res.statusCode || 502,
            headers: res.headers,
            body: Buffer.concat(chunks),
          });
        });
      },
    );

    req.on("error", reject);
    if (bodyBuffer && bodyBuffer.length > 0) {
      req.write(bodyBuffer);
    }
    req.end();
  });
}

async function handleProxy(request, { params }) {
  const segments = params?.path || [];
  const baseUrl = getBackendBaseUrl();
  const incomingUrl = new URL(request.url);
  const targetUrl = new URL(`${baseUrl}/${segments.join("/")}${incomingUrl.search}`);

  const method = request.method.toUpperCase();
  const forwardHeaders = {};
  for (const key of ["authorization", "content-type", "accept", "cookie"]) {
    const val = request.headers.get(key);
    if (val) forwardHeaders[key] = val;
  }

  let bodyBuffer = null;
  if (method !== "GET" && method !== "HEAD") {
    const arr = await request.arrayBuffer();
    if (arr.byteLength > 0) {
      bodyBuffer = Buffer.from(arr);
      forwardHeaders["content-length"] = String(bodyBuffer.length);
    }
  }

  try {
    const upstream = await forwardToBackend(targetUrl, method, forwardHeaders, bodyBuffer);
    const responseHeaders = new Headers();
    if (upstream.headers["content-type"]) {
      responseHeaders.set("content-type", String(upstream.headers["content-type"]));
    }
    const setCookies = upstream.headers["set-cookie"];
    if (Array.isArray(setCookies)) {
      for (const c of setCookies) responseHeaders.append("set-cookie", c);
    } else if (typeof setCookies === "string") {
      responseHeaders.append("set-cookie", setCookies);
    }

    // Status 204/304 tidak boleh membawa body
    if (upstream.status === 204 || upstream.status === 304) {
      return new NextResponse(null, { status: upstream.status, headers: responseHeaders });
    }

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (err) {
    return NextResponse.json(
      { status: false, message: "Gagal terhubung ke backend server.", detail: err?.message },
      { status: 502 },
    );
  }
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PUT = handleProxy;
export const PATCH = handleProxy;
export const DELETE = handleProxy;
export const HEAD = handleProxy;
