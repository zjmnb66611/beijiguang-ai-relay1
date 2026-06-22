# 国内可用部署说明

本项目已经发布到 GitHub 作为源码仓库。由于它包含 Next.js 前台、Next.js 管理后台、Express API、PostgreSQL、Redis、邮件、支付和 AI 模型代理，不能只靠 GitHub Pages 完整运行。

## 推荐架构

- 源码托管：GitHub
- 运行环境：国内云服务器或国内可访问的容器平台
- 数据库：PostgreSQL
- 缓存/限流：Redis
- 域名：建议使用已备案域名，并配置 HTTPS

## 生产服务

需要分别运行：

- `apps/web`：官网与用户控制台，默认端口 `3000`
- `apps/admin`：管理后台，默认端口 `3001`
- `apps/api`：后端 API，默认端口 `4000`
- `apps/api` worker：后台任务进程

## 关键环境变量

复制 `.env.example` 为 `.env` 后配置生产值：

- `WEB_URL`：官网地址，例如 `https://www.example.cn`
- `ADMIN_URL`：管理后台地址，例如 `https://admin.example.cn`
- `API_URL` / `NEXT_PUBLIC_API_URL`：API 地址，例如 `https://api.example.cn`
- `DATABASE_URL`：PostgreSQL 连接串
- `REDIS_URL`：Redis 连接串
- `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`：至少 32 位随机字符串
- `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GOOGLE_GENERATIVE_AI_API_KEY`：模型供应商密钥
- `OPENAI_BASE_URL` / `ANTHROPIC_BASE_URL` / `GOOGLE_GENERATIVE_AI_BASE_URL`：可选。国内部署时可配置为国内可访问的合规模型网关或企业中转地址。
- `STRIPE_*`：如需支付功能再配置
- `RESEND_API_KEY` / `MAIL_FROM`：如需邮件验证再配置

## 部署命令

```bash
pnpm install --frozen-lockfile
pnpm db:generate
pnpm build
pnpm db:migrate
pnpm --filter @beijiguang/db seed
```

启动：

```bash
pnpm --filter @beijiguang/web start
pnpm --filter @beijiguang/admin start
pnpm --filter @beijiguang/api start
pnpm --filter @beijiguang/api start:worker
```

## 为什么不直接用 GitHub Pages

GitHub Pages 只适合静态文件托管。本项目需要 API 服务、数据库、Redis、后台任务和登录鉴权，因此 GitHub Pages 不能完整承载生产站点。
