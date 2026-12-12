import { logRouteError } from '@/lib/logger';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyRequestOrigin } from '@/lib/auth';
import { checkRateLimit, extractClientIp } from '@/lib/rate-limit';
import { addProductReview } from '@/lib/store-repo';

const reviewSchema = z.object({
  productId: z.number().int().positive(),
  authorName: z.string().min(2).max(80),
  authorEmail: z.string().email().optional().or(z.literal('')),
  rating: z.number().int().min(1).max(5).default(5),
  title: z.string().min(2).max(120).default('Customer Review'),
  comment: z.string().min(5).max(1000),
});

export async function POST(req: Request) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ success: false, error: 'Forbidden origin.' }, { status: 403 });
  }
  const clientIp = extractClientIp(req);
  const rl = await checkRateLimit({
    key: `reviews:${clientIp}`,
    limit: 15,
    windowMs: 10 * 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many review submissions. Please wait a bit.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  try {
    const body = await req.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid review data.' },
        { status: 400 }
      );
    }

    const review = await addProductReview({
      productId: parsed.data.productId,
      authorName: parsed.data.authorName,
      authorEmail: parsed.data.authorEmail || undefined,
      rating: parsed.data.rating,
      title: parsed.data.title,
      comment: parsed.data.comment,
    });

    return NextResponse.json({ success: true, review }, { status: 201 });
  } catch (err) {
    await logRouteError('api/reviews', err);
    return NextResponse.json({ success: false, error: 'Could not save review.' }, { status: 500 });
  }
}
