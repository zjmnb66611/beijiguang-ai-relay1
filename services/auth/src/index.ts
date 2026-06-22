import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { getDb, type Role, type User } from "@beijiguang/db";
import { blacklistSession, isSessionBlacklisted } from "@beijiguang/rate-limit";
import { assertEnv, sha256, type JwtClaims } from "@beijiguang/utils";

const ACCESS_SECONDS = 15 * 60;
const REFRESH_SECONDS = 30 * 24 * 60 * 60;

export type AuthContext = Pick<User, "id" | "email" | "name" | "role" | "status" | "emailVerifiedAt">;

function publicUser(user: User) {
  return { id: user.id, email: user.email, name: user.name, role: user.role, status: user.status, emailVerifiedAt: user.emailVerifiedAt };
}

export class AuthService {
  async register(input: { email: string; password: string; name?: string }, meta?: { ip?: string; userAgent?: string }) {
    const db = getDb();
    const email = input.email.trim().toLowerCase();
    const existing = await db.user.findUnique({ where: { email } });
    if (existing) throw new Error("EMAIL_ALREADY_EXISTS");
    const passwordHash = await bcrypt.hash(input.password, 12);
    const user = await db.user.create({ data: { email, name: input.name?.trim(), passwordHash } });
    const verificationToken = await this.createEmailVerification(user.id);
    return { user: publicUser(user), verificationToken, ...(await this.issueTokens(user, meta)) };
  }

  async login(input: { email: string; password: string }, meta?: { ip?: string; userAgent?: string }) {
    const db = getDb();
    const email = input.email.trim().toLowerCase();
    const user = await db.user.findUnique({ where: { email } });
    if (!user || user.status !== "active") throw new Error("INVALID_CREDENTIALS");
    if (user.lockedUntil && user.lockedUntil > new Date()) throw new Error("ACCOUNT_TEMPORARILY_LOCKED");
    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      const failures = user.failedLoginAttempts + 1;
      await db.user.update({ where: { id: user.id }, data: { failedLoginAttempts: failures, lockedUntil: failures >= 5 ? new Date(Date.now() + 15 * 60_000) : null } });
      throw new Error("INVALID_CREDENTIALS");
    }
    await db.user.update({ where: { id: user.id }, data: { failedLoginAttempts: 0, lockedUntil: null } });
    return { user: publicUser(user), ...(await this.issueTokens(user, meta)) };
  }

  async refresh(refreshToken: string, meta?: { ip?: string; userAgent?: string }) {
    const claims = jwt.verify(refreshToken, assertEnv("JWT_REFRESH_SECRET")) as JwtClaims;
    if (claims.type !== "refresh") throw new Error("INVALID_REFRESH_TOKEN");
    const db = getDb();
    const session = await db.session.findUnique({ where: { refreshTokenHash: sha256(refreshToken) }, include: { user: true } });
    if (!session || session.revokedAt || session.expiresAt < new Date() || session.user.status !== "active") throw new Error("INVALID_REFRESH_TOKEN");
    await db.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
    await blacklistSession(session.jti, ACCESS_SECONDS);
    return { user: publicUser(session.user), ...(await this.issueTokens(session.user, meta)) };
  }

  async createEmailVerification(userId: string): Promise<string> {
    const rawToken = `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll("-", "");
    const db = getDb();
    await db.$transaction([
      db.emailVerificationToken.deleteMany({ where: { userId, usedAt: null } }),
      db.emailVerificationToken.create({ data: { userId, tokenHash: sha256(rawToken), expiresAt: new Date(Date.now() + 24 * 60 * 60_000) } }),
    ]);
    return rawToken;
  }

  async verifyEmail(rawToken: string) {
    const db = getDb();
    const token = await db.emailVerificationToken.findUnique({ where: { tokenHash: sha256(rawToken) } });
    if (!token || token.usedAt || token.expiresAt < new Date()) throw new Error("INVALID_OR_EXPIRED_VERIFICATION_TOKEN");
    const [, user] = await db.$transaction([
      db.emailVerificationToken.update({ where: { id: token.id }, data: { usedAt: new Date() } }),
      db.user.update({ where: { id: token.userId }, data: { emailVerifiedAt: new Date() } }),
    ]);
    return publicUser(user);
  }

  async logout(refreshToken: string): Promise<void> {
    const claims = jwt.decode(refreshToken) as JwtClaims | null;
    if (!claims?.jti) return;
    await getDb().session.updateMany({ where: { jti: claims.jti, revokedAt: null }, data: { revokedAt: new Date() } });
    await blacklistSession(claims.jti, REFRESH_SECONDS);
  }

  async verifyAccess(accessToken: string): Promise<AuthContext> {
    const claims = jwt.verify(accessToken, assertEnv("JWT_ACCESS_SECRET")) as JwtClaims;
    if (claims.type !== "access" || await isSessionBlacklisted(claims.jti)) throw new Error("INVALID_ACCESS_TOKEN");
    const user = await getDb().user.findUnique({ where: { id: claims.sub } });
    if (!user || user.status !== "active") throw new Error("INVALID_ACCESS_TOKEN");
    return publicUser(user);
  }

  requireRole(user: AuthContext, allowed: Role[]): void {
    if (!allowed.includes(user.role)) throw new Error("FORBIDDEN");
  }

  private async issueTokens(user: User, meta?: { ip?: string; userAgent?: string }) {
    const jti = crypto.randomUUID();
    const base = { sub: user.id, email: user.email, role: user.role, jti };
    const accessToken = jwt.sign({ ...base, type: "access" }, assertEnv("JWT_ACCESS_SECRET"), { expiresIn: ACCESS_SECONDS });
    const refreshToken = jwt.sign({ ...base, type: "refresh" }, assertEnv("JWT_REFRESH_SECRET"), { expiresIn: REFRESH_SECONDS });
    await getDb().session.create({ data: { userId: user.id, jti, refreshTokenHash: sha256(refreshToken), ipAddress: meta?.ip, userAgent: meta?.userAgent, expiresAt: new Date(Date.now() + REFRESH_SECONDS * 1000) } });
    return { accessToken, refreshToken, expiresIn: ACCESS_SECONDS };
  }
}

export const authService = new AuthService();
