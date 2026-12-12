import type { CatalogCategory, CatalogProduct } from './types';
import { sanitizeImageUrl } from './utils';

/** One spreadsheet row after checking, ready to be saved. */
export interface PlannedImportRow {
  rowNumber: number;
  action: 'create_product' | 'add_shade' | 'update_shade';
  sku: string;
  /** Same value for every row that belongs to the same product. */
  groupKey: string;
  productId: number | null;
  variantId: number | null;
  /** Product-level fields, only used when action is create_product. */
  product: {
    name: string;
    brand: string;
    categorySlug: string;
    description: string;
    imageUrl: string;
  } | null;
  /** For updates only the fields that were filled in are present. */
  shade: {
    shadeName?: string;
    shadeHex?: string;
    sizeLabel?: string;
    priceCents?: number;
    compareAtPriceCents?: number | null;
    stock?: number;
    barcode?: string;
    imageUrl?: string | null;
  };
  label: string;
}

export interface ImportRowError {
  row: number;
  sku?: string;
  name?: string;
  error: string;
}

export interface ImportPlan {
  rows: PlannedImportRow[];
  errors: ImportRowError[];
  summary: {
    totalRows: number;
    newProducts: number;
    newShades: number;
    updatedShades: number;
  };
}

const HEX = /^#[0-9a-fA-F]{6}$/;

function money(raw: string | undefined): number | null | 'invalid' {
  if (raw === undefined || raw.trim() === '') return null;
  const n = Number(raw.replace(/[^0-9.-]/g, ''));
  if (!Number.isFinite(n)) return 'invalid';
  return Math.round(n * 100);
}

const norm = (v: string) => v.trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Checks every row of an uploaded sheet against the current catalog and decides what would happen.
 * Rows with the same product name + brand become one product with several shades. A SKU that already
 * exists updates that shade (blank cells keep the current value). Nothing is saved here.
 */
export function planCatalogImport(
  rawRows: Array<{ rowNumber: number; raw: Record<string, string> }>,
  catalog: { categories: CatalogCategory[]; products: CatalogProduct[] }
): ImportPlan {
  const errors: ImportRowError[] = [];
  const rows: PlannedImportRow[] = [];

  const categoryLookup = new Map<string, string>();
  for (const c of catalog.categories) {
    categoryLookup.set(norm(c.slug), c.slug);
    categoryLookup.set(norm(c.name), c.slug);
  }
  const defaultCategory = catalog.categories[0]?.slug;

  const variantBySku = new Map<string, { productId: number; variant: CatalogProduct['variants'][number] }>();
  const barcodeOwner = new Map<string, string>(); // barcode -> sku
  const productByKey = new Map<string, CatalogProduct>();
  for (const p of catalog.products) {
    productByKey.set(`${norm(p.name)}|${norm(p.brand)}`, p);
    for (const v of p.variants) {
      variantBySku.set(v.sku.toUpperCase(), { productId: p.id, variant: v });
      barcodeOwner.set(v.barcode, v.sku.toUpperCase());
    }
  }

  const seenSkus = new Set<string>();
  const newGroups = new Set<string>();
  const shadeKeysInFile = new Set<string>();

  for (const { rowNumber, raw } of rawRows) {
    const get = (k: string) => (raw[k] ?? '').trim();
    const sku = get('sku').toUpperCase();
    const name = get('name');
    const fail = (error: string) => errors.push({ row: rowNumber, sku: sku || undefined, name: name || undefined, error });

    if (sku.length < 2 || sku.length > 40) {
      fail('SKU is required (2 to 40 characters).');
      continue;
    }
    if (seenSkus.has(sku)) {
      fail(`SKU "${sku}" appears more than once in this file.`);
      continue;
    }
    seenSkus.add(sku);

    let shadeHex = get('shadeHex');
    if (shadeHex && !shadeHex.startsWith('#') && /^[0-9a-fA-F]{6}$/.test(shadeHex)) shadeHex = `#${shadeHex}`;
    if (shadeHex && !HEX.test(shadeHex)) {
      fail('Shade hex must look like #RRGGBB.');
      continue;
    }

    const priceRaw = get('price') || (get('priceCents') ? String(Number(get('priceCents')) / 100) : '');
    const price = money(priceRaw);
    const compareAt = money(get('compareAtPrice'));
    if (price === 'invalid' || compareAt === 'invalid') {
      fail('Price is not a valid number.');
      continue;
    }
    if (price !== null && price < 100) {
      fail('Price must be at least GH₵1.00.');
      continue;
    }

    const stockRaw = get('stock').replace(/[^0-9-]/g, '');
    const stock = stockRaw.length > 0 ? Math.round(Number(stockRaw)) : undefined;
    if (stock !== undefined && (!Number.isFinite(stock) || stock < 0)) {
      fail('Stock cannot be negative.');
      continue;
    }

    const barcodeRaw = get('barcode');
    const shadeImageRaw = get('shadeImageUrl');
    if (shadeImageRaw && !(shadeImageRaw.startsWith('/') || /^https?:\/\//i.test(shadeImageRaw))) {
      fail('Shade photo must be a web address starting with http(s):// or a /path.');
      continue;
    }

    const existing = variantBySku.get(sku);

    if (existing) {
      // ----- update an existing shade -----
      const v = existing.variant;
      const effectivePrice = price ?? v.priceCents;
      if (compareAt !== null && compareAt <= effectivePrice) {
        fail('The "was" price must be higher than the selling price.');
        continue;
      }
      if (barcodeRaw && barcodeRaw !== v.barcode) {
        if (barcodeRaw.length < 4 || barcodeRaw.length > 40) {
          fail('Barcode must be 4 to 40 characters.');
          continue;
        }
        if (barcodeOwner.has(barcodeRaw)) {
          fail(`Barcode "${barcodeRaw}" is already used by ${barcodeOwner.get(barcodeRaw)}.`);
          continue;
        }
        barcodeOwner.set(barcodeRaw, sku);
      }
      const parent = catalog.products.find((p) => p.id === existing.productId);
      rows.push({
        rowNumber,
        action: 'update_shade',
        sku,
        groupKey: `id:${existing.productId}`,
        productId: existing.productId,
        variantId: v.id,
        product: null,
        shade: {
          ...(get('shadeName') ? { shadeName: get('shadeName') } : {}),
          ...(shadeHex ? { shadeHex } : {}),
          ...(get('sizeLabel') ? { sizeLabel: get('sizeLabel') } : {}),
          ...(price !== null ? { priceCents: price } : {}),
          ...(compareAt !== null ? { compareAtPriceCents: compareAt } : {}),
          ...(stock !== undefined ? { stock } : {}),
          ...(barcodeRaw ? { barcode: barcodeRaw } : {}),
          ...(shadeImageRaw ? { imageUrl: shadeImageRaw } : {}),
        },
        label: `${parent?.name ?? 'Product'} · ${v.shadeName}`,
      });
      continue;
    }

    // ----- create a shade (and the product when it is new) -----
    if (name.length < 2 || name.length > 120) {
      fail('Product name is required (2 to 120 characters) for a new SKU.');
      continue;
    }
    const brand = get('brand') || 'BeauTen';
    const shadeName = get('shadeName') || 'Standard';
    const sizeLabel = get('sizeLabel') || 'Standard';
    if (price === null) {
      fail('Price is required for a new SKU.');
      continue;
    }
    if (compareAt !== null && compareAt <= price) {
      fail('The "was" price must be higher than the selling price.');
      continue;
    }
    const barcode = barcodeRaw || (sku.length >= 4 ? sku : '');
    if (barcode.length < 4 || barcode.length > 40) {
      fail('Barcode must be 4 to 40 characters (or leave it empty and use a SKU of 4+ characters).');
      continue;
    }
    if (barcodeOwner.has(barcode)) {
      fail(`Barcode "${barcode}" is already used by ${barcodeOwner.get(barcode)}.`);
      continue;
    }

    const key = `${norm(name)}|${norm(brand)}`;
    const existingProduct = productByKey.get(key);
    const groupKey = existingProduct ? `id:${existingProduct.id}` : `new:${key}`;

    const shadeKey = `${groupKey}|${norm(shadeName)}|${norm(sizeLabel)}`;
    const clashOnProduct = existingProduct?.variants.find(
      (v) => norm(v.shadeName) === norm(shadeName) && norm(v.sizeLabel) === norm(sizeLabel)
    );
    if (clashOnProduct || shadeKeysInFile.has(shadeKey)) {
      fail(
        `"${shadeName}" in size "${sizeLabel}" already exists on this product${
          clashOnProduct ? ` (SKU ${clashOnProduct.sku})` : ' in this file'
        }. Use that SKU to update it.`
      );
      continue;
    }

    let productSpec: PlannedImportRow['product'] = null;
    if (!existingProduct && !newGroups.has(groupKey)) {
      const rawCat = norm(get('categorySlug'));
      const categorySlug = rawCat ? categoryLookup.get(rawCat) : defaultCategory;
      if (!categorySlug) {
        fail(`Unknown category "${get('categorySlug')}". Use a slug from the "Valid Categories" sheet.`);
        continue;
      }
      productSpec = {
        name,
        brand,
        categorySlug,
        description: get('description') || `${name} by ${brand}.`,
        imageUrl: sanitizeImageUrl(get('imageUrl')),
      };
      newGroups.add(groupKey);
    }

    shadeKeysInFile.add(shadeKey);
    barcodeOwner.set(barcode, sku);
    rows.push({
      rowNumber,
      action: productSpec ? 'create_product' : 'add_shade',
      sku,
      groupKey,
      productId: existingProduct?.id ?? null,
      variantId: null,
      product: productSpec,
      shade: {
        shadeName,
        shadeHex: shadeHex || '#EE2D7A',
        sizeLabel,
        priceCents: price,
        compareAtPriceCents: compareAt,
        stock: stock ?? 0,
        barcode,
        imageUrl: shadeImageRaw || null,
      },
      label: `${name} · ${shadeName}`,
    });
  }

  return {
    rows,
    errors,
    summary: {
      totalRows: rawRows.length,
      newProducts: rows.filter((r) => r.action === 'create_product').length,
      newShades: rows.filter((r) => r.action !== 'update_shade').length,
      updatedShades: rows.filter((r) => r.action === 'update_shade').length,
    },
  };
}
