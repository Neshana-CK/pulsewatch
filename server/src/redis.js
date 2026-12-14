import IORedis from "ioredis";
import { config } from "./config.js";

// BullMQ requires maxRetriesPerRequest: null on its connections.
export function createRedis() {
  return new IORedis(config.redisUrl, { maxRetriesPerRequest: null });
}

// Shared client used for caching and locks.
export const redis = createRedis();
