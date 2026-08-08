import "dotenv/config";
import { Worker } from "bullmq";
import { connectDB } from "../config/db.js";
import { createRedisConnection } from "../config/redis.js";
import { executeAutomationAction } from "../services/automationActionService.js";

if (process.env.REDIS_URL === "memory") {
  console.log("Automation worker skipped because REDIS_URL=memory");
  process.exit(0);
}

await connectDB();

const worker = new Worker(
  "automation",
  async (job) => {
    return executeAutomationAction(job.data);
  },
  {
    connection: createRedisConnection(),
    concurrency: 10,
  }
);

worker.on("completed", (job) => console.log("Automation completed", job.id));
worker.on("failed", (job, err) => console.error("Automation failed", job?.id, err.message));

console.log("Automation worker running");
