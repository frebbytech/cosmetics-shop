import { logRouteError } from '@/lib/logger';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSession, verifyRequestOrigin, type SessionPayload } from '@/lib/auth';
import {
  addVariantToProduct,
  deleteVariantByAdmin,
  getStockHistory,
  isUserAccountActive,
  updateVariantByAdmin,
} from '@/lib/store-repo';

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Shade color must be a valid hex code.');
const optionalImage = z
  .string()
  .max(1000)
  .nullable()
  .optional()
  .refine(
    (v) => !v || v.trim() === '' || v.trim().startsWith('/') || /^https?:\/\//i.test(v.trim()),
    'Shade photo must be a web address starting with http(s):// or a /path.'
  );

const fields = {
  shadeName: z.string().trim().min(1, 'Shade name is required.').max(60),
  shadeHex: hexColor,
  sizeLabel: z.string().trim().min(1, 'Size is required.').max(40),
  priceCents: z.number().int().min(100, 'Price must be at least GH₵1.00.'),
  compareAtPriceCents: z.number().int().min(100).nullable(),
  stock: z.number().int().min(0, 'Stock cannot be negative.'),
  sku: z.string().trim().min(2, 'SKU must be at least 2 characters.').max(40),
  barcode: z.string().trim().min(4, 'Barcode must be at least 4 characters.').max(40),
};

const addSchema = z
  .object({
    productId: z.number().int().positive(),
    ...fields,
    shadeHex: hexColor.default('#EE2D7A'),
    sizeLabel: fields.sizeLabel.default('Standard'),
    compareAtPriceCents: fields.compareAtPriceCents.default(null),
    stock: fields.stock.default(0),
    imageUrl: optionalImage,
  })
  .refine(
    (v) => v.compareAtPriceCents === null || v.compareAtPriceCents > v.priceCents,
    { message: 'The "was" price must be higher than the selling price.', path: ['compareAtPriceCents'] }
  );

const updateSchema = z.object({
  variantId: z.number().int().positive(),
  shadeName: fields.shadeName.optional(),
  shadeHex: hexColor.optional(),
  sizeLabel: fields.sizeLabel.optional(),
  priceCents: fields.priceCents.optional(),
  compareAtPriceCents: fields.compareAtPriceCents.optional(),
  stock: fields.stock.optional(),
  sku: fields.sku.optional(),
  barcode: fields.barcode.optional(),
  imageUrl: optionalImage,
  stockNote: z.string().max(200).optional(),
});

const deleteSchema = z.object({ variantId: z.number().int().positive() });

async function requireAdmin(req: Request, checkOrigin: boolean): Promise<
  { ok: true; session: SessionPayload } | { ok: false; res: NextResponse }
> {
  if (checkOrigin && !verifyRequestOrigin(req)) {
    return {
      ok: false,
      res: NextResponse.json({ success: false, error: 'Forbidden origin.' }, { status: 403 }),
    };
  }
  const session = await getServerSession();
  if (!session || session.role !== 'admin' || !(await isUserAccountActive(session.userId))) {
    return {
      ok: false,
      res: NextResponse.json({ success: false, error: 'Admin access required.' }, { status: 403 }),
    };
  }
  return { ok: true, session };
}

const actorOf = (s: SessionPayload) => ({ userId: s.userId, userName: s.name });

/** Stock history (admin only). Optional ?variantId= and ?limit= */
export async function GET(req: Request) {
  const auth = await requireAdmin(req, false);
  if (!auth.ok) return auth.res;
  try {
    const url = new URL(req.url);
    const variantId = Number(url.searchParams.get('variantId'));
    const limit = Number(url.searchParams.get('limit'));
    const history = await getStockHistory({
      variantId: Number.isInteger(variantId) && variantId > 0 ? variantId : undefined,
      limit: Number.isFinite(limit) && limit > 0 ? limit : undefined,
    });
    return NextResponse.json({ success: true, history });
  } catch (err) {
    await logRouteError('api/catalog/variant', err);
    return NextResponse.json({ success: false, error: 'Could not load stock history.' }, { status: 500 });
  }
}

/** Add a new shade / size to an existing product. */
export async function POST(req: Request) {
  const auth = await requireAdmin(req, true);
  if (!auth.ok) return auth.res;
  try {
    const parsed = addSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid shade details.' },
        { status: 400 }
      );
    }
    const res = await addVariantToProduct(
      { ...parsed.data, imageUrl: parsed.data.imageUrl ?? null },
      actorOf(auth.session)
    );
    if (!res.success) {
      return NextResponse.json(
        { success: false, error: res.error },
        { status: res.notFound ? 404 : 400 }
      );
    }
    return NextResponse.json({ success: true, variant: res.variant }, { status: 201 });
  } catch (err) {
    await logRouteError('api/catalog/variant', err);
    return NextResponse.json({ success: false, error: 'Could not add the shade.' }, { status: 500 });
  }
}

/** Edit any field of a shade, including stock and price. Admin only. */
export async function PATCH(req: Request) {
  const auth = await requireAdmin(req, true);
  if (!auth.ok) return auth.res;
  try {
    const parsed = updateSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid variant update.' },
        { status: 400 }
      );
    }
    const res = await updateVariantByAdmin(parsed.data, actorOf(auth.session));
    if (!res.success) {
      return NextResponse.json(
        { success: false, error: res.error },
        { status: res.notFound ? 404 : 400 }
      );
    }
    return NextResponse.json({ success: true, variant: res.variant });
  } catch (err) {
    await logRouteError('api/catalog/variant', err);
    return NextResponse.json({ success: false, error: 'Update failed.' }, { status: 500 });
  }
}

/** Remove a shade (a product always keeps at least one). */
export async function DELETE(req: Request) {
  const auth = await requireAdmin(req, true);
  if (!auth.ok) return auth.res;
  try {
    const parsed = deleteSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid shade.' }, { status: 400 });
    }
    const res = await deleteVariantByAdmin(parsed.data.variantId, actorOf(auth.session));
    if (!res.success) {
      return NextResponse.json(
        { success: false, error: res.error },
        { status: res.notFound ? 404 : 400 }
      );
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    await logRouteError('api/catalog/variant', err);
    return NextResponse.json({ success: false, error: 'Could not delete the shade.' }, { status: 500 });
  }
}
