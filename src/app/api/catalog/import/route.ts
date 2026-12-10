import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSession, verifyRequestOrigin } from '@/lib/auth';
import {
  buildProductTemplateBuffer,
  type ExportFormat,
  parseProductImportFile,
} from '@/lib/spreadsheet';
import {
  createProductWithVariant,
  getCatalogData,
  isUserAccountActive,
} from '@/lib/store-repo';
import { sanitizeImageUrl } from '@/lib/utils';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_IMPORT_ROWS = 1000;

const productImportRowSchema = z.object({
  name: z.string().min(2, 'Product name must be at least 2 characters.').max(120),
  brand: z.string().min(1).max(80),
  categorySlug: z.string().min(1, 'Category slug is required.'),
  description: z.string().min(5).max(1200),
  shadeName: z.string().min(1).max(60),
  shadeHex: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Shade Hex must be a valid #RRGGBB code.'),
  sizeLabel: z.string().min(1).max(40),
  priceCents: z.number().int().min(100, 'Price must be at least GH₵1.00.'),
  stock: z.number().int().min(0, 'Stock cannot be negative.'),
  sku: z.string().min(2, 'SKU must be at least 2 characters.').max(40),
  barcode: z.string().min(4, 'Barcode must be at least 4 characters.').max(40),
  imageUrl: z.string(),
});

export async function GET(req: Request) {
  const session = await getServerSession();
  if (!session || session.role !== 'admin' || !(await isUserAccountActive(session.userId))) {
    return NextResponse.json({ success: false, error: 'Admin access required.' }, { status: 403 });
  }

  try {
    const url = new URL(req.url);
    const formatParam = url.searchParams.get('format')?.toLowerCase();
    const format: ExportFormat = formatParam === 'xlsx' ? 'xlsx' : 'csv';

    const { categories } = await getCatalogData({ includeInactive: true });
    const buffer = await buildProductTemplateBuffer(format, categories);

    const ext = format === 'xlsx' ? 'xlsx' : 'csv';
    const contentType =
      format === 'xlsx'
        ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        : 'text/csv; charset=utf-8';

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="beauten-products-template.${ext}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('Failed generating product template:', err);
    return NextResponse.json(
      { success: false, error: 'Could not generate sample template.' },
      { status: 500 }
    );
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
    const formData = await req.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: 'Select a CSV or Excel (.xlsx) file to import.' },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { success: false, error: 'The uploaded file is empty.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { success: false, error: 'File exceeds the 5 MB upload limit.' },
        { status: 400 }
      );
    }

    const arrayBuf = await file.arrayBuffer();
    const rawRows = await parseProductImportFile(file.name, Buffer.from(arrayBuf));

    if (rawRows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No product data rows found in the uploaded file.' },
        { status: 400 }
      );
    }

    if (rawRows.length > MAX_IMPORT_ROWS) {
      return NextResponse.json(
        {
          success: false,
          error: `Upload contains ${rawRows.length} rows, exceeding the ${MAX_IMPORT_ROWS}-row limit per import.`,
        },
        { status: 400 }
      );
    }

    const { categories } = await getCatalogData({ includeInactive: true });
    const categorySlugLookup = new Map<string, string>();
    for (const cat of categories) {
      categorySlugLookup.set(cat.slug.toLowerCase(), cat.slug);
      categorySlugLookup.set(cat.name.toLowerCase(), cat.slug);
    }
    const defaultCategorySlug = categories[0]?.slug || 'lipsticks-balms';

    let importedCount = 0;
    const errors: Array<{ row: number; sku?: string; name?: string; error: string }> = [];

    for (const { rowNumber, raw } of rawRows) {
      const name = (raw.name ?? '').trim();
      const brand = (raw.brand ?? '').trim() || 'BeauTen';
      const rawCat = (raw.categorySlug ?? '').trim().toLowerCase();
      const categorySlug = rawCat
        ? (categorySlugLookup.get(rawCat) ?? raw.categorySlug.trim())
        : defaultCategorySlug;

      const description =
        (raw.description ?? '').trim() || `${name || 'Beauty product'} by ${brand}.`;
      const shadeName = (raw.shadeName ?? '').trim() || 'Standard';

      let shadeHex = (raw.shadeHex ?? '').trim() || '#EE2D7A';
      if (shadeHex && !shadeHex.startsWith('#') && /^[0-9a-fA-F]{6}$/.test(shadeHex)) {
        shadeHex = `#${shadeHex}`;
      }

      const sizeLabel = (raw.sizeLabel ?? '').trim() || 'Standard';

      const cleanPriceStr = (raw.price ?? '').replace(/[^0-9.-]/g, '');
      const cleanCentsStr = (raw.priceCents ?? '').replace(/[^0-9-]/g, '');
      const priceCents =
        cleanCentsStr.length > 0 && cleanPriceStr.length === 0
          ? Math.round(Number(cleanCentsStr))
          : Math.round(Number(cleanPriceStr) * 100);

      const cleanStockStr = (raw.stock ?? '').replace(/[^0-9-]/g, '');
      const stock = cleanStockStr.length > 0 ? Math.round(Number(cleanStockStr)) : 0;

      const sku = (raw.sku ?? '').trim().toUpperCase();
      const barcode = (raw.barcode ?? '').trim() || (sku.length >= 4 ? sku : '');
      const imageUrl = sanitizeImageUrl(raw.imageUrl);

      const candidate = {
        name,
        brand,
        categorySlug,
        description,
        shadeName,
        shadeHex,
        sizeLabel,
        priceCents,
        stock,
        sku,
        barcode,
        imageUrl,
      };

      const validated = productImportRowSchema.safeParse(candidate);
      if (!validated.success) {
        errors.push({
          row: rowNumber,
          sku: sku || undefined,
          name: name || undefined,
          error: validated.error.issues[0]?.message || 'Invalid row values.',
        });
        continue;
      }

      const created = await createProductWithVariant(validated.data);
      if (!created.success) {
        errors.push({
          row: rowNumber,
          sku: validated.data.sku,
          name: validated.data.name,
          error: created.error || 'Could not import row.',
        });
        continue;
      }

      importedCount++;
    }

    return NextResponse.json(
      {
        success: importedCount > 0 || errors.length === 0,
        totalRows: rawRows.length,
        importedCount,
        failedCount: errors.length,
        errors,
      },
      { status: importedCount > 0 ? 201 : 400 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Bulk import failed.';
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
