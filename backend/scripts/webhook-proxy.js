import "dotenv/config";
import http from "node:http";

const proxyPort = Number(process.env.WEBHOOK_PROXY_PORT || 5050);
const backendUrl = new URL(process.env.WEBHOOK_BACKEND_URL || "http://127.0.0.1:5000");
const backendFallbackAttempts = Number(process.env.WEBHOOK_BACKEND_FALLBACK_ATTEMPTS || 10);
const allowedPath = "/api/webhooks/indiamart";
const token = process.env.WEBHOOK_PROXY_TOKEN || "";

function sendJson(res, status, payload) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(payload));
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}

const server = http.createServer(async (req, res) => {
  try {
    const incomingUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

    if (req.method === "GET" && incomingUrl.pathname === "/health") {
      return sendJson(res, 200, { ok: true, proxy: "indiamart-webhook" });
    }

    if (req.method !== "POST" || incomingUrl.pathname !== allowedPath) {
      return sendJson(res, 404, { success: false, message: "Only IndiaMART webhook is exposed" });
    }

    if (token && incomingUrl.searchParams.get("token") !== token) {
      return sendJson(res, 401, { success: false, message: "Invalid webhook token" });
    }

    const body = await readBody(req);
    const response = await forwardToBackend(incomingUrl, req, body);

    const responseBody = await response.arrayBuffer();
    res.writeHead(response.status, {
      "content-type": response.headers.get("content-type") || "application/json",
    });
    res.end(Buffer.from(responseBody));
  } catch (error) {
    console.error("Webhook proxy error", error);
    sendJson(res, 502, { success: false, message: "Webhook proxy failed" });
  }
});

async function forwardToBackend(incomingUrl, req, body) {
  const startPort = Number(backendUrl.port || 80);

  for (let offset = 0; offset < backendFallbackAttempts; offset += 1) {
    const targetUrl = new URL(allowedPath, backendUrl);
    targetUrl.port = String(startPort + offset);
    incomingUrl.searchParams.forEach((value, key) => targetUrl.searchParams.set(key, value));

    try {
      return await fetch(targetUrl, {
        method: "POST",
        headers: {
          "content-type": req.headers["content-type"] || "application/json",
          "x-webhook-token": req.headers["x-webhook-token"] || "",
        },
        body,
      });
    } catch (error) {
      if (offset === backendFallbackAttempts - 1) throw error;
      console.warn(`Backend ${targetUrl.origin} unavailable. Trying next port...`);
    }
  }
}

server.listen(proxyPort, "127.0.0.1", () => {
  console.log(`IndiaMART webhook proxy listening on http://127.0.0.1:${proxyPort}`);
});
