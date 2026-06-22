import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const models = [
  { slug: "gpt-4.1", provider: "openai", providerModel: "gpt-4.1", priority: 10, inputCostPerMToken: 2, outputCostPerMToken: 8, maxContextTokens: 1_047_576 },
  { slug: "claude-sonnet-4", provider: "anthropic", providerModel: "claude-sonnet-4-20250514", priority: 20, inputCostPerMToken: 3, outputCostPerMToken: 15, maxContextTokens: 200_000 },
  { slug: "gemini-2.5-pro", provider: "google", providerModel: "gemini-2.5-pro", priority: 30, inputCostPerMToken: 1.25, outputCostPerMToken: 10, maxContextTokens: 1_048_576 },
];

for (const model of models) {
  await db.model.upsert({ where: { slug: model.slug }, create: model, update: model });
}

if (process.env.SEED_ADMIN_EMAIL && process.env.SEED_ADMIN_PASSWORD) {
  if (process.env.SEED_ADMIN_PASSWORD.length < 12) throw new Error("SEED_ADMIN_PASSWORD must contain at least 12 characters");
  const passwordHash = await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD, 12);
  await db.user.upsert({
    where: { email: process.env.SEED_ADMIN_EMAIL.toLowerCase() },
    create: { email: process.env.SEED_ADMIN_EMAIL.toLowerCase(), name: "Platform Admin", passwordHash, role: "super_admin", emailVerifiedAt: new Date(), monthlyTokenQuota: 1_000_000_000n },
    update: { passwordHash, role: "super_admin", status: "active", emailVerifiedAt: new Date() },
  });
}

console.log(`Seeded ${models.length} model routes${process.env.SEED_ADMIN_EMAIL ? " and the admin account" : ""}.`);
await db.$disconnect();
