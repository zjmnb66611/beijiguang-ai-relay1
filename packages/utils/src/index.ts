import { createHash, randomBytes } from "node:crypto";

export type Role = "user" | "admin" | "super_admin";

export type JwtClaims = {
  sub: string;
  role: Role;
  email: string;
  jti: string;
  type: "access" | "refresh";
};

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type ChatRequest = {
  model: string;
  messages: ChatMessage[];
  stream?: boolean;
  api_key?: string;
};

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function createApiKey(): { raw: string; hash: string; prefix: string; lastFour: string } {
  const secret = randomBytes(24).toString("base64url");
  const raw = `bjg_live_${secret}`;
  return { raw, hash: sha256(raw), prefix: raw.slice(0, 14), lastFour: raw.slice(-4) };
}

export function assertEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}
