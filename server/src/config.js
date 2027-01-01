import "dotenv/config";

export const config = {
  port: Number(process.env.PORT || 4000),
  mongoUri: process.env.MONGO_URI || "mongodb://localhost:27017/pulsewatch",
  redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
  jwtSecret: process.env.JWT_SECRET || "dev-secret-change-me",
  failureThreshold: Number(process.env.FAILURE_THRESHOLD || 3),
  slackWebhook: process.env.SLACK_WEBHOOK_URL || "",
  allowPrivateTargets: process.env.ALLOW_PRIVATE_TARGETS === "true",
  checkRetentionDays: Number(process.env.CHECK_RETENTION_DAYS || 30),
  runWorkerInApi: process.env.RUN_WORKER_IN_API === "true",
};
