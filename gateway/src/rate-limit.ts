import type { NextFunction, Request, Response } from 'express';

/**
 * Ограничение частоты запросов по алгоритму «корзина маркеров».
 * Состояние хранится в памяти экземпляра шлюза; при нескольких репликах
 * лимит действует на каждую реплику отдельно.
 */
export class TokenBucketLimiter {
  private readonly buckets = new Map<string, { tokens: number; updatedAt: number }>();

  constructor(
    private readonly capacity: number,
    private readonly refillPerSecond: number,
    private readonly now: () => number = Date.now,
  ) {}

  take(key: string): boolean {
    const time = this.now();
    const bucket = this.buckets.get(key) ?? { tokens: this.capacity, updatedAt: time };
    const elapsed = (time - bucket.updatedAt) / 1000;
    bucket.tokens = Math.min(this.capacity, bucket.tokens + elapsed * this.refillPerSecond);
    bucket.updatedAt = time;
    const allowed = bucket.tokens >= 1;
    if (allowed) bucket.tokens -= 1;
    this.buckets.set(key, bucket);
    return allowed;
  }

  middleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      if (this.take(req.ip ?? 'unknown')) {
        next();
        return;
      }
      res.status(429).json({ errors: [{ message: 'Слишком много запросов, повторите позже' }] });
    };
  }
}
