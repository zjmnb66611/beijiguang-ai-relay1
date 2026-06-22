import "dotenv/config";
import { Worker } from "bullmq";
import pino from "pino";
import { getDb } from "@beijiguang/db";
import { redisConnection } from "./queue.js";

const logger = pino({ level: process.env.LOG_LEVEL ?? "info" });

const worker = new Worker(
  "usage-rollup",
  async (job) => {
    await getDb().systemLog.create({ data: { level: "info", service: "usage-worker", event: "usage.rollup", message: `Usage rollup processed for ${job.data.requestId}`, metadata: job.data } });
  },
  { connection: redisConnection(), concurrency: Number(process.env.WORKER_CONCURRENCY ?? 20) },
);

worker.on("completed", (job) => logger.debug({ jobId: job.id }, "usage rollup completed"));
worker.on("failed", (job, error) => logger.error({ jobId: job?.id, error }, "usage rollup failed"));

async function shutdown() {
  await worker.close();
  await getDb().$disconnect();
  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
