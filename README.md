# 北极光 AI Relay Platform

商业级 AI API 中转、开发者控制台、订阅计费与运营后台 monorepo。

## 结构

- `apps/web`：Next.js 14 官网、登录与开发者控制台
- `apps/admin`：Next.js 14 管理后台
- `apps/api`：Express API、网关、鉴权与 Stripe webhook
- `packages/ui`：共享 UI 与设计令牌
- `packages/db`：Prisma schema 与数据库客户端
- `packages/utils`：共享类型与工具
- `services/*`：auth、billing、proxy、rate-limit 领域服务

## 本地运行

1. 复制 `.env.example` 为 `.env` 并填写密钥。
2. 启动 PostgreSQL 与 Redis：`docker compose up -d`。
3. 安装依赖：`pnpm install`。
4. 生成 Prisma Client：`pnpm db:generate`。
5. 迁移数据库：`pnpm db:migrate`。
6. 初始化模型目录与管理员：`pnpm --filter @beijiguang/db seed`。管理员账号来自 `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`。
7. 启动全栈：`pnpm dev`。

默认端口：Web `3000`、Admin `3001`、API `4000`。

Vercel 可分别以 `apps/web`、`apps/admin`、`apps/api` 为 Root Directory 部署；API 已包含 serverless 入口。BullMQ worker 需要部署在支持常驻进程的运行环境中。

## 商业链路

- 注册后必须完成邮箱验证，才能创建 API Key；开发环境会在响应中返回一次性验证 token。
- API Key 仅展示一次，数据库只保存 SHA-256 哈希、前缀和末四位。
- `POST /api/v1/chat` 支持 `auto/best` 路由、供应商故障转移、SSE 响应、密钥级限流、月度额度与成本日志。
- Stripe Checkout、Customer Portal 和签名 webhook 分别负责购买、订阅管理与账单状态同步。
- Admin 独立站点受 JWT + RBAC 保护，可暂停用户、调整套餐和开关模型。
- 登录页中的“游客体验”是唯一使用演示数据的入口，且不会创建密钥或支付会话。

## 验证

- `pnpm typecheck`：全 monorepo 类型校验。
- `pnpm build`：生产构建。
- `pnpm test:unit`：密钥、成本和模型回退单元测试。
- `TEST_API_URL=http://localhost:4000 TEST_API_KEY=... pnpm test:integration`：运行真实 API 健康检查与 SSE 合约测试；未提供环境变量时安全跳过。
