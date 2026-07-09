import { randomUUID } from "node:crypto";
import type { User } from "@chat/database";
import type {
  AuthResult,
  LoginInput,
  PublicUser,
  RegisterInput,
} from "@chat/shared";
import { AppError } from "../../utils/app-error";
import { hashPassword, verifyPassword } from "../../utils/password";
import { hashToken } from "../../utils/token-hash";
import {
  getAccessTokenExpiresInSeconds,
  getRefreshTokenExpiresInSeconds,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../../utils/jwt";
import { toPublicUser } from "../../utils/user-mapper";
import { authRepository, type AuthRepository } from "./auth.repository";

/**
 * Auth business logic. No Express types — reusable from HTTP and future sockets.
 */
export class AuthService {
  constructor(private readonly repo: AuthRepository = authRepository) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const existing = await this.repo.findUserByEmail(input.email);
    if (existing) {
      throw AppError.conflict("An account with this email already exists");
    }

    const passwordHash = await hashPassword(input.password);
    const user = await this.repo.createUser({
      name: input.name,
      email: input.email,
      passwordHash,
    });

    return this.issueAuthResult(user);
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.repo.findUserByEmail(input.email);
    if (!user) {
      // Same message for missing user and bad password (enumeration resistance).
      throw AppError.unauthorized("Invalid email or password");
    }

    const valid = await verifyPassword(input.password, user.password);
    if (!valid) {
      throw AppError.unauthorized("Invalid email or password");
    }

    return this.issueAuthResult(user);
  }

  async refresh(rawRefreshToken: string): Promise<AuthResult> {
    let payload;
    try {
      payload = verifyRefreshToken(rawRefreshToken);
    } catch {
      throw AppError.unauthorized("Invalid or expired refresh token");
    }

    const tokenHash = hashToken(rawRefreshToken);
    const stored = await this.repo.findRefreshTokenByHash(tokenHash);

    if (!stored || stored.id !== payload.jti) {
      throw AppError.unauthorized("Invalid or expired refresh token");
    }

    if (stored.revokedAt) {
      // Possible token reuse after rotation — revoke all for this user.
      await this.repo.revokeAllRefreshTokensForUser(stored.userId);
      throw AppError.unauthorized("Refresh token has been revoked");
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      throw AppError.unauthorized("Invalid or expired refresh token");
    }

    // Rotate: revoke old token, issue new pair.
    await this.repo.revokeRefreshToken(stored.id);

    return this.issueAuthResult(stored.user);
  }

  async logout(rawRefreshToken: string): Promise<void> {
    try {
      const payload = verifyRefreshToken(rawRefreshToken);
      const tokenHash = hashToken(rawRefreshToken);
      const stored = await this.repo.findRefreshTokenByHash(tokenHash);

      if (stored && stored.id === payload.jti && !stored.revokedAt) {
        await this.repo.revokeRefreshToken(stored.id);
      }
    } catch {
      // Logout is idempotent: invalid tokens still return success at controller.
    }
  }

  async getMe(userId: string): Promise<PublicUser> {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw AppError.notFound("User not found");
    }
    return toPublicUser(user);
  }

  private async issueAuthResult(user: User): Promise<AuthResult> {
    const refreshTokenId = randomUUID();
    const refreshExpiresIn = getRefreshTokenExpiresInSeconds();
    const expiresAt = new Date(Date.now() + refreshExpiresIn * 1000);

    const accessToken = signAccessToken({
      sub: user.id,
      email: user.email,
    });

    const refreshToken = signRefreshToken({
      sub: user.id,
      jti: refreshTokenId,
    });

    await this.repo.createRefreshToken({
      id: refreshTokenId,
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt,
    });

    return {
      user: toPublicUser(user),
      tokens: {
        accessToken,
        refreshToken,
        expiresIn: getAccessTokenExpiresInSeconds(),
      },
    };
  }
}

export const authService = new AuthService();
