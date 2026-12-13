import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as crypto from 'crypto';
import { RedisCacheService } from '../cache/redis-cache.service';

export const AUTH_RATE_LIMIT_POLICIES = 'auth_rate_limit_policies';
export type AuthRateLimitIdentity = 'ip' | 'email' | 'email-ip';
export interface AuthRateLimitPolicy {
  bucket: string;
  limit: number;
  windowSeconds: number;
  identity: AuthRateLimitIdentity;
}

export const AuthRateLimit = (...policies: AuthRateLimitPolicy[]) =>
  SetMetadata(AUTH_RATE_LIMIT_POLICIES, policies);

@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly counters: RedisCacheService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const policies = this.reflector.getAllAndOverride<AuthRateLimitPolicy[]>(AUTH_RATE_LIMIT_POLICIES, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!policies?.length) return true;

    const http = context.switchToHttp();
    const request = http.getRequest<any>();
    const response = http.getResponse<any>();
    const ip = String(request.ip || request.socket?.remoteAddress || 'unknown');
    const email = String(request.body?.email || request.body?.username || '').trim().toLowerCase();

    for (const policy of policies) {
      if ((policy.identity === 'email' || policy.identity === 'email-ip') && !email) continue;
      const identity = policy.identity === 'ip' ? ip : policy.identity === 'email' ? email : `${email}\n${ip}`;
      const digest = crypto.createHash('sha256').update(identity).digest('hex');
      const counter = await this.counters.incrementWithTtl(
        `vocabflow:auth-rate:${policy.bucket}:${digest}`,
        policy.windowSeconds,
      );
      if (counter.count > policy.limit) {
        response?.setHeader?.('Retry-After', String(counter.ttlSeconds));
        throw new HttpException('Too many attempts. Please try again later.', HttpStatus.TOO_MANY_REQUESTS);
      }
    }

    return true;
  }
}
