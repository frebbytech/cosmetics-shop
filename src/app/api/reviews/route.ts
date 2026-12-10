import { NextResponse } from 'next/server';
import { z } from 'zod';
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
  } catch {
    return NextResponse.json({ success: false, error: 'Could not save review.' }, { status: 500 });
  }
}
