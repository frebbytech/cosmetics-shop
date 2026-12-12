import { logRouteError } from '@/lib/logger';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSession, verifyRequestOrigin } from '@/lib/auth';
import {
  createProductWithVariant,
  getCatalogData,
  isUserAccountActive,
  updateProductByAdmin,
} from '@/lib/store-repo';
import { sanitizeImageUrl } from '@/lib/utils';

const createProductSchema = z.object({
  name: z
    .string()
    .min(2, 'Product name must be at least 2 characters.')
    .max(120, 'Product name must be 120 characters or less.'),
  brand: z.string().min(1, 'Brand is required.').max(80).default('BeauTen'),
  categorySlug: z.string().min(1, 'Category is required.'),
  description: z
    .string()
    .min(5, 'Description must be at least 5 characters.')
    .max(1200, 'Description must be 1200 characters or less.'),
  shadeName: z.string().min(1, 'Shade name is required.').max(60),
  shadeHex: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Shade color must be a valid hex code.')
    .default('#EE2D7A'),
  sizeLabel: z.string().min(1, 'Size label is required.').max(40).default('Standard'),
  priceCents: z.number().int().min(100, 'Price must be at least GH₵1.00.'),
  stock: z.number().int().min(0, 'Opening stock cannot be negative.'),
  sku: z
    .string()
    .min(2, 'SKU must be at least 2 characters.')
    .max(40, 'SKU must be 40 characters or less.'),
  barcode: z
    .string()
    .min(4, 'Barcode must be at least 4 characters.')
    .max(40, 'Barcode must be 40 characters or less.'),
  imageUrl: z.string().optional(),
  shadeImageUrl: z.string().max(1000).nullable().optional(),
  featured: z.boolean().optional(),
  newBadge: z.boolean().optional(),
  draft: z.boolean().optional(),
});

const updateProductSchema = z.object({
  productId: z.number().int().positive(),
  name: z
    .string()
    .min(2, 'Product name must be at least 2 characters.')
    .max(120, 'Product name must be 120 characters or less.')
    .optional(),
  brand: z.string().min(1, 'Brand is required.').max(80).optional(),
  categorySlug: z.string().min(1, 'Category is required.').optional(),
  description: z
    .string()
    .min(5, 'Description must be at least 5 characters.')
    .max(1200, 'Description must be 1200 characters or less.')
    .optional(),
  ingredients: z.string().max(1200).optional(),
  imageUrl: z.string().optional(),
  featured: z.boolean().optional(),
  trending: z.boolean().optional(),
  bestSelling: z.boolean().optional(),
  active: z.boolean().optional(),
  draft: z.boolean().optional(),
});

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const wantsInactive = url.searchParams.get('includeInactive') === '1';
    let includeInactive = false;

    if (wantsInactive) {
      const session = await getServerSession();
      if (session?.role === 'admin' && (await isUserAccountActive(session.userId))) {
        includeInactive = true;
      }
    }

    const data = await getCatalogData({ includeInactive });
    return NextResponse.json({ success: true, ...data });
  } catch (err) {
    await logRouteError('api/catalog', err);
    return NextResponse.json({ success: false, error: 'Failed to load catalog.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ success: false, error: 'Forbidden origin.' }, { status: 403 });
  }
  const session = await getServerSession();
  if (!session || session.role !== 'admin' || !(await isUserAccountActive(session.userId))) {
    return NextResponse.json({ success: false, error: 'Admin access required.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid product payload.' },
        { status: 400 }
      );
    }

    const res = await createProductWithVariant({
      ...parsed.data,
      imageUrl: sanitizeImageUrl(parsed.data.imageUrl),
      shadeImageUrl: parsed.data.shadeImageUrl?.trim()
        ? sanitizeImageUrl(parsed.data.shadeImageUrl)
        : null,
      actor: { userId: session.userId, userName: session.name },
    });

    if (!res.success) {
      return NextResponse.json({ success: false, error: res.error }, { status: 400 });
    }
    return NextResponse.json({ success: true, product: res.product }, { status: 201 });
  } catch (err) {
    await logRouteError('api/catalog', err);
    return NextResponse.json({ success: false, error: 'Could not save product.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ success: false, error: 'Forbidden origin.' }, { status: 403 });
  }
  const session = await getServerSession();
  if (!session || session.role !== 'admin' || !(await isUserAccountActive(session.userId))) {
    return NextResponse.json({ success: false, error: 'Admin access required.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = updateProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid product update.' },
        { status: 400 }
      );
    }

    const res = await updateProductByAdmin({
      ...parsed.data,
      imageUrl:
        parsed.data.imageUrl !== undefined
          ? sanitizeImageUrl(parsed.data.imageUrl)
          : undefined,
    });

    if (!res.success) {
      return NextResponse.json({ success: false, error: res.error }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    await logRouteError('api/catalog', err);
    return NextResponse.json({ success: false, error: 'Could not update product.' }, { status: 500 });
  }
}
