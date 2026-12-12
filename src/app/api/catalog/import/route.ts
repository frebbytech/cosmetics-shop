import { NextResponse } from 'next/server';
import { getServerSession, verifyRequestOrigin } from '@/lib/auth';
import {
  buildProductTemplateBuffer,
  type ExportFormat,
  parseProductImportFile,
} from '@/lib/spreadsheet';
import { planCatalogImport } from '@/lib/catalog-import';
import { applyCatalogImport, getCatalogData, isUserAccountActive } from '@/lib/store-repo';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_IMPORT_ROWS = 1000;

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
    const mode = formData.get('mode') === 'apply' ? 'apply' : 'preview';
    const asDraft = formData.get('asDraft') !== 'false';

    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: 'Select a CSV or Excel (.xlsx) file to import.' },
        { status: 400 }
      );
    }
    if (file.size === 0) {
      return NextResponse.json({ success: false, error: 'The uploaded file is empty.' }, { status: 400 });
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { success: false, error: 'File exceeds the 5 MB upload limit.' },
        { status: 400 }
      );
    }

    const rawRows = await parseProductImportFile(file.name, Buffer.from(await file.arrayBuffer()));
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

    const catalog = await getCatalogData({ includeInactive: true });
    const plan = planCatalogImport(rawRows, catalog);
    const body = {
      mode,
      totalRows: plan.summary.totalRows,
      summary: plan.summary,
      errors: plan.errors,
      failedCount: plan.errors.length,
      preview: plan.rows.slice(0, 200).map((r) => ({
        row: r.rowNumber,
        action: r.action,
        sku: r.sku,
        label: r.label,
      })),
    };

    if (mode === 'preview') {
      return NextResponse.json({ success: plan.errors.length === 0, saved: false, ...body });
    }

    // All-or-nothing: any problem row stops the whole import.
    if (plan.errors.length > 0) {
      return NextResponse.json(
        {
          success: false,
          saved: false,
          error: 'Fix the rows listed below and upload again. Nothing was saved.',
          ...body,
        },
        { status: 400 }
      );
    }

    const applied = await applyCatalogImport(plan.rows, {
      asDraft,
      actor: { userId: session.userId, userName: session.name },
    });
    if (!applied.success) {
      return NextResponse.json(
        { success: false, saved: false, error: applied.error, ...body },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { success: true, saved: true, importedCount: plan.rows.length, asDraft, ...body },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Bulk import failed.';
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
