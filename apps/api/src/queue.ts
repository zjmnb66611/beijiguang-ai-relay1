import { Queue } from "bullmq";

let usageQueue: Queue | null = null;

export function redisConnection() {
  const url = new URL(process.env.REDIS_URL ?? "redis://localhost:6379");
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: url.password || undefined,
    tls: url.protocol === "rediss:" ? {} : undefined,
  };
}

export function getUsageQueue(): Queue {
  if (!usageQueue) {
    usageQueue = new Queue("usage-rollup", {
      connection: redisConnection(),
      defaultJobOptions: { attempts: 4, backoff: { type: "exponential", delay: 1000 }, removeOnComplete: 1000, removeOnFail: 5000 },
    });
  }
  return usageQueue;
}

export async function enqueueUsageRollup(data: { requestId: string; userId: string; model: string; provider: string; tokens: number }) {
  await getUsageQueue().add("rollup", data, { jobId: data.requestId });
}
