import Redis from "ioredis";

let redis: Redis | null = null;

export function getRedis(): Redis {
  if (!redis) {
    redis = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379", {
      lazyConnect: true,
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
    });
  }
  return redis;
}

const slidingWindowScript = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local member = ARGV[4]
redis.call('ZREMRANGEBYSCORE', key, 0, now - window)
local count = redis.call('ZCARD', key)
if count >= limit then
  local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
  return {0, count, oldest[2] or now}
end
redis.call('ZADD', key, now, member)
redis.call('PEXPIRE', key, window)
return {1, count + 1, now + window}
`;

export type RateLimitResult = { allowed: boolean; remaining: number; resetAt: number };

export async function checkRateLimit(identifier: string, limit: number, windowMs = 60_000): Promise<RateLimitResult> {
  const now = Date.now();
  const member = `${now}:${crypto.randomUUID()}`;
  const result = (await getRedis().eval(slidingWindowScript, 1, `rl:${identifier}`, now, windowMs, limit, member)) as [number, number, number];
  return { allowed: result[0] === 1, remaining: Math.max(0, limit - result[1]), resetAt: Number(result[2]) };
}

export async function blacklistSession(jti: string, ttlSeconds: number): Promise<void> {
  await getRedis().set(`session:blacklist:${jti}`, "1", "EX", Math.max(1, ttlSeconds));
}

export async function isSessionBlacklisted(jti: string): Promise<boolean> {
  return (await getRedis().exists(`session:blacklist:${jti}`)) === 1;
}
