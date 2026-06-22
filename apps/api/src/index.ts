import "dotenv/config";
import "express-async-errors";
import express, { type NextFunction, type Request, type Response } from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import pino from "pino";
import pinoHttp from "pino-http";
import { z } from "zod";
import { authService, type AuthContext } from "@beijiguang/auth";
import { billingService } from "@beijiguang/billing";
import { getDb, Prisma } from "@beijiguang/db";
import { modelProxyService } from "@beijiguang/proxy";
import { checkRateLimit } from "@beijiguang/rate-limit";
import { createApiKey, sha256 } from "@beijiguang/utils";
import { enqueueUsageRollup } from "./queue.js";
import { sendVerificationEmail } from "./mailer.js";

const logger = pino({ level: process.env.LOG_LEVEL ?? "info", redact: ["req.headers.authorization", "req.headers.cookie", "password", "api_key"] });
const app = express();
const port = Number(process.env.PORT ?? 4000);
const allowedOrigins = [process.env.WEB_URL ?? "http://localhost:3000", process.env.ADMIN_URL ?? "http://localhost:3001"];
const refreshCookieOptions = {
  httpOnly: true,
  secure: process.env.SESSION_COOKIE_SECURE ? process.env.SESSION_COOKIE_SECURE === "true" : process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/api/auth",
  maxAge: 30 * 24 * 60 * 60 * 1000,
};

type AuthedRequest = Request & { user?: AuthContext };
type ApiKeyWithUser = Prisma.ApiKeyGetPayload<{ include: { user: true } }>;

app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: allowedOrigins, credentials: true, methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"], allowedHeaders: ["Authorization", "Content-Type", "x-api-key"], exposedHeaders: ["X-RateLimit-Remaining", "X-RateLimit-Reset"] }));
app.use(pinoHttp({ logger }));
app.use("/api", (_request, response, next) => { response.setHeader("Cache-Control", "no-store"); next(); });

app.post("/api/stripe/webhook", express.raw({ type: "application/json" }), async (request, response) => {
  try {
    const signature = request.header("stripe-signature");
    if (!signature || !Buffer.isBuffer(request.body)) return response.status(400).json({ error: "INVALID_WEBHOOK" });
    const event = billingService.constructWebhook(request.body, signature);
    await billingService.processEvent(event);
    return response.json({ received: true });
  } catch (error) {
    logger.warn({ error }, "stripe webhook rejected");
    return response.status(400).json({ error: "INVALID_WEBHOOK_SIGNATURE" });
  }
});

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

const authSchema = z.object({ email: z.string().email(), password: z.string().min(8).max(128), name: z.string().min(2).max(80).optional() });
const chatSchema = z.object({ model: z.string().min(1).max(120), messages: z.array(z.object({ role: z.enum(["system", "user", "assistant"]), content: z.string().min(1).max(100_000) })).min(1).max(128), stream: z.boolean().optional(), api_key: z.string().optional() });

async function authMiddleware(request: AuthedRequest, response: Response, next: NextFunction) {
  try {
    const header = request.header("authorization");
    if (!header?.startsWith("Bearer ")) return response.status(401).json({ error: "UNAUTHORIZED" });
    request.user = await authService.verifyAccess(header.slice(7));
    return next();
  } catch {
    return response.status(401).json({ error: "UNAUTHORIZED" });
  }
}

function requireRole(roles: AuthContext["role"][]) {
  return (request: AuthedRequest, response: Response, next: NextFunction) => {
    if (!request.user || !roles.includes(request.user.role)) return response.status(403).json({ error: "FORBIDDEN" });
    return next();
  };
}

function requireTrustedOrigin(request: Request, response: Response, next: NextFunction) {
  const origin = request.header("origin");
  if (!origin || allowedOrigins.includes(origin)) return next();
  return response.status(403).json({ error: "UNTRUSTED_ORIGIN" });
}

function extractAssistantText(provider: string, body: unknown): string {
  const payload = body as Record<string, any>;
  if (provider === "openai") return payload.choices?.[0]?.message?.content ?? "";
  if (provider === "anthropic") return payload.content?.map((part: { text?: string }) => part.text ?? "").join("") ?? "";
  return payload.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text ?? "").join("") ?? "";
}

app.get("/health", async (_request, response) => {
  try {
    await getDb().$queryRaw`SELECT 1`;
    return response.json({ status: "ok", service: "beijiguang-api", timestamp: new Date().toISOString() });
  } catch {
    return response.status(503).json({ status: "degraded", service: "beijiguang-api" });
  }
});

app.post("/api/auth/register", requireTrustedOrigin, async (request, response) => {
  try {
    const rate = await checkRateLimit(`register:${request.ip}`, 5, 60 * 60_000);
    if (!rate.allowed) return response.status(429).json({ error: "TOO_MANY_REGISTRATION_ATTEMPTS", resetAt: rate.resetAt });
    const input = authSchema.parse(request.body);
    const result = await authService.register(input, { ip: request.ip, userAgent: request.header("user-agent") });
    const emailSent = await sendVerificationEmail({ email: result.user.email, token: result.verificationToken }).catch((error) => {
      logger.warn({ error, userId: result.user.id }, "registration completed but verification email was not delivered");
      return false;
    });
    response.cookie("bjg_refresh", result.refreshToken, refreshCookieOptions);
    return response.status(201).json({
      user: result.user,
      accessToken: result.accessToken,
      expiresIn: result.expiresIn,
      verificationRequired: true,
      emailSent,
      ...(process.env.NODE_ENV !== "production" ? { devVerificationToken: result.verificationToken } : {}),
    });
  } catch (error) {
    return response.status(error instanceof z.ZodError ? 422 : 400).json({ error: error instanceof Error ? error.message : "REGISTER_FAILED" });
  }
});

app.post("/api/auth/login", requireTrustedOrigin, async (request, response) => {
  try {
    const rate = await checkRateLimit(`login:${request.ip}`, 10, 15 * 60_000);
    if (!rate.allowed) return response.status(429).json({ error: "TOO_MANY_LOGIN_ATTEMPTS", resetAt: rate.resetAt });
    const input = authSchema.pick({ email: true, password: true }).parse(request.body);
    const result = await authService.login(input, { ip: request.ip, userAgent: request.header("user-agent") });
    response.cookie("bjg_refresh", result.refreshToken, refreshCookieOptions);
    return response.json({ user: result.user, accessToken: result.accessToken, expiresIn: result.expiresIn });
  } catch (error) {
    return response.status(error instanceof z.ZodError ? 422 : 401).json({ error: error instanceof Error ? error.message : "LOGIN_FAILED" });
  }
});

app.post("/api/auth/refresh", requireTrustedOrigin, async (request, response) => {
  try {
    const refreshToken = request.cookies.bjg_refresh as string | undefined;
    if (!refreshToken) return response.status(401).json({ error: "REFRESH_TOKEN_REQUIRED" });
    const result = await authService.refresh(refreshToken, { ip: request.ip, userAgent: request.header("user-agent") });
    response.cookie("bjg_refresh", result.refreshToken, refreshCookieOptions);
    return response.json({ user: result.user, accessToken: result.accessToken, expiresIn: result.expiresIn });
  } catch {
    return response.status(401).json({ error: "INVALID_REFRESH_TOKEN" });
  }
});

app.post("/api/auth/logout", requireTrustedOrigin, async (request, response) => {
  const refreshToken = request.cookies.bjg_refresh as string | undefined;
  if (refreshToken) await authService.logout(refreshToken);
  response.clearCookie("bjg_refresh", { path: "/api/auth" });
  return response.status(204).send();
});

app.get("/api/me", authMiddleware, async (request: AuthedRequest, response) => {
  return response.json({ user: request.user });
});

app.post("/api/auth/verify-email/resend", authMiddleware, async (request: AuthedRequest, response) => {
  if (request.user!.emailVerifiedAt) return response.status(204).send();
  const rate = await checkRateLimit(`verify-email:${request.user!.id}`, 3, 60 * 60_000);
  if (!rate.allowed) return response.status(429).json({ error: "VERIFICATION_EMAIL_RATE_LIMITED", resetAt: rate.resetAt });
  const token = await authService.createEmailVerification(request.user!.id);
  const emailSent = await sendVerificationEmail({ email: request.user!.email, token }).catch((error) => {
    logger.warn({ error, userId: request.user!.id }, "verification email was not delivered");
    return false;
  });
  return response.status(202).json({ emailSent, ...(process.env.NODE_ENV !== "production" ? { devVerificationToken: token } : {}) });
});

app.post("/api/auth/verify-email/confirm", async (request, response) => {
  const { token } = z.object({ token: z.string().min(32).max(256) }).parse(request.body);
  const user = await authService.verifyEmail(token);
  return response.json({ user });
});

app.get("/api/keys", authMiddleware, async (request: AuthedRequest, response) => {
  const keys = await getDb().apiKey.findMany({ where: { userId: request.user!.id, revokedAt: null }, select: { id: true, name: true, prefix: true, lastFour: true, rateLimitPerMinute: true, allowedIps: true, lastUsedAt: true, createdAt: true }, orderBy: { createdAt: "desc" } });
  return response.json({ data: keys });
});

app.post("/api/keys", authMiddleware, async (request: AuthedRequest, response) => {
  if (!request.user!.emailVerifiedAt) return response.status(403).json({ error: "EMAIL_VERIFICATION_REQUIRED" });
  const input = z.object({ name: z.string().min(1).max(80), rateLimitPerMinute: z.number().int().min(1).max(100_000).default(60), allowedIps: z.array(z.string().ip()).max(32).default([]) }).parse(request.body);
  const generated = createApiKey();
  const key = await getDb().apiKey.create({ data: { userId: request.user!.id, name: input.name, keyHash: generated.hash, prefix: generated.prefix, lastFour: generated.lastFour, rateLimitPerMinute: input.rateLimitPerMinute, allowedIps: input.allowedIps } });
  return response.status(201).json({ id: key.id, name: key.name, apiKey: generated.raw, warning: "This key will not be shown again." });
});

app.delete("/api/keys/:id", authMiddleware, async (request: AuthedRequest, response) => {
  const result = await getDb().apiKey.updateMany({ where: { id: String(request.params.id), userId: request.user!.id, revokedAt: null }, data: { revokedAt: new Date() } });
  return result.count ? response.status(204).send() : response.status(404).json({ error: "KEY_NOT_FOUND" });
});

app.post("/api/v1/chat", async (request, response) => {
  const requestId = `req_${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`;
  const startedAt = Date.now();
  let keyRecord: ApiKeyWithUser | null = null;
  try {
    const input = chatSchema.parse(request.body);
    const rawKey = request.header("x-api-key") ?? (request.header("authorization")?.startsWith("Bearer bjg_") ? request.header("authorization")!.slice(7) : undefined) ?? input.api_key;
    if (!rawKey) return response.status(401).json({ error: "API_KEY_REQUIRED", requestId });
    keyRecord = await getDb().apiKey.findUnique({ where: { keyHash: sha256(rawKey) }, include: { user: true } });
    if (!keyRecord || keyRecord.revokedAt || keyRecord.user.status !== "active") return response.status(401).json({ error: "INVALID_API_KEY", requestId });
    if (keyRecord.allowedIps.length && !keyRecord.allowedIps.includes(request.ip ?? "")) return response.status(403).json({ error: "IP_NOT_ALLOWED", requestId });
    const rate = await checkRateLimit(`key:${keyRecord.id}`, keyRecord.rateLimitPerMinute);
    response.setHeader("X-RateLimit-Remaining", String(rate.remaining));
    response.setHeader("X-RateLimit-Reset", String(rate.resetAt));
    if (!rate.allowed) return response.status(429).json({ error: "RATE_LIMIT_EXCEEDED", requestId });
    const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
    const used = await getDb().usageLog.aggregate({ where: { userId: keyRecord.userId, createdAt: { gte: monthStart } }, _sum: { inputTokens: true, outputTokens: true } });
    const usedTokens = BigInt((used._sum.inputTokens ?? 0) + (used._sum.outputTokens ?? 0));
    if (usedTokens >= keyRecord.user.monthlyTokenQuota) return response.status(402).json({ error: "MONTHLY_QUOTA_EXCEEDED", requestId });
    const modelConfigs = await getDb().model.findMany({ where: { enabled: true }, orderBy: { priority: "asc" } });
    if (input.model !== "auto/best" && !modelConfigs.some((model) => model.slug === input.model)) return response.status(404).json({ error: "MODEL_NOT_AVAILABLE", requestId });
    const routed = await modelProxyService.chat({ ...input, api_key: undefined }, modelConfigs.map((model) => model.slug));
    const pricing = modelConfigs.find((model) => model.slug === routed.routeSlug);
    const routedCostUsd = pricing
      ? Number(((routed.inputTokens * Number(pricing.inputCostPerMToken) + routed.outputTokens * Number(pricing.outputCostPerMToken)) / 1_000_000).toFixed(8))
      : routed.costUsd;
    await getDb().$transaction([
      getDb().apiKey.update({ where: { id: keyRecord.id }, data: { lastUsedAt: new Date() } }),
      getDb().usageLog.create({ data: { requestId, userId: keyRecord.userId, apiKeyId: keyRecord.id, model: routed.routeSlug, provider: routed.provider, inputTokens: routed.inputTokens, outputTokens: routed.outputTokens, costUsd: routedCostUsd, latencyMs: routed.latencyMs, success: true, statusCode: routed.statusCode } }),
    ]);
    void enqueueUsageRollup({ requestId, userId: keyRecord.userId, model: routed.routeSlug, provider: routed.provider, tokens: routed.inputTokens + routed.outputTokens }).catch((error) => logger.warn({ error, requestId }, "usage rollup enqueue failed"));
    if (input.stream) {
      response.status(200);
      response.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      response.setHeader("Cache-Control", "no-cache, no-transform");
      response.setHeader("Connection", "keep-alive");
      response.flushHeaders();
      const chunk = { id: requestId, object: "chat.completion.chunk", model: routed.routeSlug, provider: routed.provider, choices: [{ index: 0, delta: { role: "assistant", content: extractAssistantText(routed.provider, routed.body) }, finish_reason: "stop" }] };
      response.write(`data: ${JSON.stringify(chunk)}\n\n`);
      response.write(`data: ${JSON.stringify({ id: requestId, usage: { input_tokens: routed.inputTokens, output_tokens: routed.outputTokens, cost_usd: routedCostUsd } })}\n\n`);
      return response.end("data: [DONE]\n\n");
    }
    return response.status(200).json({ id: requestId, model: routed.routeSlug, provider_model: routed.model, provider: routed.provider, data: routed.body, usage: { input_tokens: routed.inputTokens, output_tokens: routed.outputTokens, cost_usd: routedCostUsd }, latency_ms: routed.latencyMs });
  } catch (error) {
    if (keyRecord) await getDb().usageLog.create({ data: { requestId, userId: keyRecord.userId, apiKeyId: keyRecord.id, model: request.body?.model ?? "unknown", provider: "unresolved", latencyMs: Date.now() - startedAt, success: false, statusCode: error instanceof z.ZodError ? 422 : 502, errorCode: error instanceof Error ? error.message.slice(0, 180) : "GATEWAY_ERROR" } }).catch(() => undefined);
    return response.status(error instanceof z.ZodError ? 422 : 502).json({ error: error instanceof z.ZodError ? "INVALID_REQUEST" : "UPSTREAM_ERROR", requestId });
  }
});

app.post("/api/billing/checkout", authMiddleware, async (request: AuthedRequest, response) => {
  const { priceId } = z.object({ priceId: z.string().min(1) }).parse(request.body);
  const session = await billingService.createCheckout(request.user!.id, request.user!.email, priceId);
  return response.json(session);
});

app.post("/api/billing/portal", authMiddleware, async (request: AuthedRequest, response) => {
  const subscription = await getDb().subscription.findFirst({ where: { userId: request.user!.id, stripeCustomerId: { not: null } }, orderBy: { createdAt: "desc" } });
  if (!subscription?.stripeCustomerId) return response.status(404).json({ error: "BILLING_CUSTOMER_NOT_FOUND" });
  const session = await billingService.createPortal(subscription.stripeCustomerId);
  return response.json({ url: session.url });
});

app.get("/api/billing", authMiddleware, async (request: AuthedRequest, response) => {
  const [subscription, invoices] = await Promise.all([
    getDb().subscription.findFirst({ where: { userId: request.user!.id }, orderBy: { createdAt: "desc" } }),
    getDb().invoice.findMany({ where: { userId: request.user!.id }, orderBy: { createdAt: "desc" }, take: 24 }),
  ]);
  return response.json({
    subscription: subscription ?? { plan: "free", status: "active", cancelAtPeriodEnd: false },
    invoices,
  });
});

app.get("/api/usage/summary", authMiddleware, async (request: AuthedRequest, response) => {
  const days = z.coerce.number().int().min(1).max(90).default(7).parse(request.query.days);
  const since = new Date(Date.now() - days * 24 * 60 * 60_000);
  type UsageDayRow = { day: Date; requests: number; tokens: bigint; latency: number | null; successRate: number | null };
  const [aggregate, successCount, timeseries, modelGroups, recent] = await Promise.all([
    getDb().usageLog.aggregate({ where: { userId: request.user!.id, createdAt: { gte: since } }, _count: { _all: true }, _sum: { inputTokens: true, outputTokens: true, costUsd: true }, _avg: { latencyMs: true } }),
    getDb().usageLog.count({ where: { userId: request.user!.id, createdAt: { gte: since }, success: true } }),
    getDb().$queryRaw<UsageDayRow[]>(Prisma.sql`
      SELECT
        date_trunc('day', "createdAt") AS day,
        COUNT(*)::int AS requests,
        COALESCE(SUM("inputTokens" + "outputTokens"), 0)::bigint AS tokens,
        AVG("latencyMs")::float AS latency,
        (AVG(CASE WHEN success THEN 1.0 ELSE 0.0 END) * 100)::float AS "successRate"
      FROM usage_logs
      WHERE "userId" = ${request.user!.id} AND "createdAt" >= ${since}
      GROUP BY 1
      ORDER BY 1
    `),
    getDb().usageLog.groupBy({ by: ["model"], where: { userId: request.user!.id, createdAt: { gte: since } }, _count: { _all: true }, orderBy: { _count: { model: "desc" } }, take: 10 }),
    getDb().usageLog.findMany({ where: { userId: request.user!.id }, orderBy: { createdAt: "desc" }, take: 12, select: { requestId: true, model: true, provider: true, success: true, statusCode: true, latencyMs: true, inputTokens: true, outputTokens: true, createdAt: true } }),
  ]);
  const requests = aggregate._count._all;
  const totalTokens = (aggregate._sum.inputTokens ?? 0) + (aggregate._sum.outputTokens ?? 0);
  return response.json({
    rangeDays: days,
    metrics: {
      requests,
      tokens: totalTokens,
      successRate: requests ? (successCount / requests) * 100 : 100,
      latencyMs: Math.round(aggregate._avg.latencyMs ?? 0),
      costUsd: Number(aggregate._sum.costUsd ?? 0),
    },
    timeseries: timeseries.map((row) => ({ date: row.day.toISOString(), requests: row.requests, tokens: Number(row.tokens), latencyMs: Math.round(row.latency ?? 0), successRate: row.successRate ?? 100 })),
    models: modelGroups.map((row) => ({ model: row.model, requests: row._count._all })),
    recent: recent.map((row) => ({ ...row, tokens: row.inputTokens + row.outputTokens })),
  });
});

app.get("/api/admin/overview", authMiddleware, requireRole(["admin", "super_admin"]), async (_request, response) => {
  const dayAgo = new Date(Date.now() - 24 * 60 * 60_000);
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const [users, activeSubscriptions, traffic, successCount, revenue, models] = await Promise.all([
    getDb().user.count({ where: { status: "active" } }),
    getDb().subscription.count({ where: { status: { in: ["active", "trialing"] } } }),
    getDb().usageLog.aggregate({ where: { createdAt: { gte: dayAgo } }, _count: { _all: true }, _avg: { latencyMs: true } }),
    getDb().usageLog.count({ where: { createdAt: { gte: dayAgo }, success: true } }),
    getDb().invoice.aggregate({ where: { status: "paid", createdAt: { gte: monthStart } }, _sum: { amountPaid: true } }),
    getDb().model.findMany({ orderBy: [{ enabled: "desc" }, { priority: "asc" }] }),
  ]);
  const requests = traffic._count._all;
  return response.json({
    metrics: {
      activeUsers: users,
      activeSubscriptions,
      requests24h: requests,
      successRate24h: requests ? (successCount / requests) * 100 : 100,
      latencyMs24h: Math.round(traffic._avg.latencyMs ?? 0),
      revenueCentsMonth: revenue._sum.amountPaid ?? 0,
    },
    models,
  });
});

app.get("/api/admin/models", authMiddleware, requireRole(["admin", "super_admin"]), async (_request, response) => {
  return response.json({ data: await getDb().model.findMany({ orderBy: [{ priority: "asc" }, { slug: "asc" }] }) });
});

app.patch("/api/admin/models/:id", authMiddleware, requireRole(["admin", "super_admin"]), async (request, response) => {
  const input = z.object({ enabled: z.boolean().optional(), priority: z.number().int().min(1).max(10_000).optional(), inputCostPerMToken: z.coerce.number().nonnegative().optional(), outputCostPerMToken: z.coerce.number().nonnegative().optional() }).parse(request.body);
  const model = await getDb().model.update({ where: { id: String(request.params.id) }, data: input });
  return response.json({ data: model });
});

app.patch("/api/admin/subscriptions/:userId", authMiddleware, requireRole(["admin", "super_admin"]), async (request, response) => {
  const input = z.object({ plan: z.enum(["free", "pro", "enterprise"]), status: z.enum(["incomplete", "trialing", "active", "past_due", "canceled", "unpaid"]).default("active") }).parse(request.body);
  const userId = String(request.params.userId);
  const existing = await getDb().subscription.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
  const subscription = existing
    ? await getDb().subscription.update({ where: { id: existing.id }, data: input })
    : await getDb().subscription.create({ data: { userId, ...input } });
  const monthlyTokenQuota = input.plan === "enterprise" ? 1_000_000_000n : input.plan === "pro" ? 10_000_000n : 100_000n;
  await getDb().user.update({ where: { id: userId }, data: { monthlyTokenQuota } });
  return response.json({ data: { ...subscription, monthlyTokenQuota: monthlyTokenQuota.toString() } });
});

app.get("/api/admin/users", authMiddleware, requireRole(["admin", "super_admin"]), async (_request, response) => {
  const users = await getDb().user.findMany({ select: { id: true, email: true, name: true, role: true, status: true, emailVerifiedAt: true, monthlyTokenQuota: true, createdAt: true, subscriptions: { select: { plan: true, status: true }, orderBy: { createdAt: "desc" }, take: 1 }, _count: { select: { apiKeys: true, usageLogs: true } } }, orderBy: { createdAt: "desc" }, take: 100 });
  return response.json({ data: users.map((user) => ({ ...user, plan: user.subscriptions[0]?.plan ?? "free", subscriptionStatus: user.subscriptions[0]?.status ?? "active", subscriptions: undefined, monthlyTokenQuota: user.monthlyTokenQuota.toString() })) });
});

app.patch("/api/admin/users/:id", authMiddleware, requireRole(["admin", "super_admin"]), async (request: AuthedRequest, response) => {
  const input = z.object({ status: z.enum(["active", "suspended", "banned"]).optional(), monthlyTokenQuota: z.coerce.bigint().positive().optional(), role: z.enum(["user", "admin", "super_admin"]).optional() }).parse(request.body);
  if (input.role === "super_admin" && request.user!.role !== "super_admin") return response.status(403).json({ error: "FORBIDDEN" });
  const user = await getDb().user.update({ where: { id: String(request.params.id) }, data: input });
  return response.json({ id: user.id, status: user.status, role: user.role, monthlyTokenQuota: user.monthlyTokenQuota.toString() });
});

app.use((_request, response) => response.status(404).json({ error: "NOT_FOUND" }));

app.use((error: Error, _request: Request, response: Response, _next: NextFunction) => {
  if (error instanceof z.ZodError) {
    return response.status(422).json({ error: "INVALID_REQUEST", details: error.flatten() });
  }
  const statusByCode: Record<string, number> = {
    EMAIL_ALREADY_EXISTS: 409,
    EMAIL_VERIFICATION_REQUIRED: 403,
    FORBIDDEN: 403,
    INVALID_CREDENTIALS: 401,
    ACCOUNT_TEMPORARILY_LOCKED: 423,
    INVALID_OR_EXPIRED_VERIFICATION_TOKEN: 400,
    STRIPE_NOT_CONFIGURED: 503,
  };
  const status = statusByCode[error.message] ?? 500;
  logger.error({ error }, "unhandled api error");
  return response.status(status).json({ error: status === 500 ? "INTERNAL_SERVER_ERROR" : error.message });
});

if (process.env.NODE_ENV !== "test" && !process.env.VERCEL) {
  app.listen(port, () => logger.info({ port }, "beijiguang api listening"));
}

export { app };
export default app;
