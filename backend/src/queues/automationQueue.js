import { Queue } from "bullmq";
import { createRedisConnection } from "../config/redis.js";
import { executeAutomationAction } from "../services/automationActionService.js";

const useMemoryQueue = process.env.REDIS_URL === "memory";

export const automationQueue = useMemoryQueue
  ? null
  : new Queue("automation", {
      connection: createRedisConnection(),
    });

export async function enqueueAutomationAction({ leadId, action }) {
  const delay = Math.max(0, Number(action.delayMinutes || 0) * 60 * 1000);

  if (useMemoryQueue) {
    const run = () =>
      executeAutomationAction({ leadId, action }).catch((error) =>
        console.error("Automation action error", error)
      );

    if (delay > 0) {
      const timeout = setTimeout(run, delay);
      timeout.unref?.();
      return { inMemory: true, delayed: true };
    }

    await run();
    return { inMemory: true };
  }

  return automationQueue.add(
    "execute-action",
    { leadId, action },
    {
      delay,
      attempts: 3,
      backoff: { type: "exponential", delay: 5000 },
      removeOnComplete: 500,
      removeOnFail: 1000,
    }
  );
}
