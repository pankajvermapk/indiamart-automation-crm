import "dotenv/config";
import express from "express";
import cors from "cors";
import { connectDB } from "./config/db.js";
import { ensureDefaultAutomations } from "./services/defaultAutomationService.js";
import webhookRoutes from "./routes/webhookRoutes.js";
import leadRoutes from "./routes/leadRoutes.js";
import automationRoutes from "./routes/automationRoutes.js";
import userRoutes from "./routes/userRoutes.js";

await connectDB();
await ensureDefaultAutomations();

const app = express();
const configuredOrigins = process.env.FRONTEND_URL?.split(",").map((origin) => origin.trim()) || [];

app.use(
  cors({
    origin(origin, callback) {
      const isLocalDev = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin || "");
      if (!origin || configuredOrigins.includes(origin) || isLocalDev) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

app.use(
  express.json({
    limit: "2mb",
    verify: (req, _res, buf) => {
      req.rawBody = Buffer.from(buf);
    },
  })
);

app.get("/health", (_req, res) => res.json({ ok: true }));

app.use("/api/webhooks", webhookRoutes);
app.use("/api/leads", leadRoutes);
app.use("/api/automations", automationRoutes);
app.use("/api/users", userRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: "Internal server error" });
});

const preferredPort = Number(process.env.PORT || 5000);
const fallbackAttempts = Number(process.env.PORT_FALLBACK_ATTEMPTS || 10);
const { server, port } = await listenWithFallback(app, preferredPort, fallbackAttempts);

async function listenWithFallback(appInstance, startPort, attempts) {
  for (let offset = 0; offset < attempts; offset += 1) {
    const candidatePort = startPort + offset;
    const result = await tryListen(appInstance, candidatePort);

    if (result.ok) {
      console.log(`API listening on port ${candidatePort}`);
      return { server: result.server, port: candidatePort };
    }

    if (result.error?.code === "EADDRINUSE") {
      console.warn(`Port ${candidatePort} is already in use. Trying ${candidatePort + 1}...`);
      continue;
    }

    throw result.error;
  }

  throw new Error(
    `No free API port found from ${startPort} to ${startPort + attempts - 1}.`
  );
}

function tryListen(appInstance, candidatePort) {
  return new Promise((resolve) => {
    const candidateServer = appInstance.listen(candidatePort);

    candidateServer.once("listening", () => {
      resolve({ ok: true, server: candidateServer });
    });

    candidateServer.once("error", (error) => {
      resolve({ ok: false, error });
    });
  });
}

function shutdown(signal) {
  console.log(`${signal} received. Closing API server on port ${port}...`);
  server.close(() => {
    console.log("API server closed");
    process.exit(0);
  });
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
process.once("SIGUSR2", () => shutdown("SIGUSR2"));
