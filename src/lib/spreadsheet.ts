import writeXlsxFile, {
  type Cell,
  type FileContent,
  type Row,
  type Sheet,
  type SheetOptions,
} from 'write-excel-file/node';
import { readSheet } from 'read-excel-file/node';
import type { CatalogCategory, OrderDTO } from '@/lib/types';

export type ExportFormat = 'csv' | 'xlsx';
export type ExportChannelFilter = 'all' | 'pos' | 'online';

/**
 * Guard against spreadsheet formula injection (=, +, -, @, tab, CR) on untrusted string cells.
 */
export function sanitizeSpreadsheetText(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  const str = String(raw);
  if (str.length === 0) return '';
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeCsvField(value: string | number | null | undefined, isNumeric = false): string {
  if (value === null || value === undefined) return '';
  if (isNumeric && typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  const safe = sanitizeSpreadsheetText(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function serializeCsvRows(
  rows: Array<Array<{ value: string | number | null | undefined; numeric?: boolean }>>
): Buffer {
  const lines = rows.map((row) =>
    row.map((cell) => escapeCsvField(cell.value, Boolean(cell.numeric))).join(',')
  );
  // Prepend UTF-8 BOM so Microsoft Excel renders GH₵ and accented text accurately
  return Buffer.from(`\uFEFF${lines.join('\r\n')}\r\n`, 'utf8');
}

export function parseCsvText(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === ',') {
      row.push(field.trim());
      field = '';
      continue;
    }
    if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
      continue;
    }
    if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
      continue;
    }

    field += ch;
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) {
      rows.push(row);
    }
  }

  return rows;
}

const ORDER_EXPORT_COLUMNS: Array<{ header: string; width: number }> = [
  { header: 'Order #', width: 18 },
  { header: 'Channel', width: 10 },
  { header: 'Date', width: 24 },
  { header: 'Order Status', width: 14 },
  { header: 'Payment Method', width: 15 },
  { header: 'Payment Status', width: 15 },
  { header: 'Customer Name', width: 22 },
  { header: 'Customer Email', width: 26 },
  { header: 'Customer Phone', width: 18 },
  { header: 'Shipping Address', width: 28 },
  { header: 'Cashier', width: 18 },
  { header: 'Promo Code', width: 14 },
  { header: 'Items Summary', width: 40 },
  { header: 'Total Units', width: 12 },
  { header: 'Subtotal (GH₵)', width: 15 },
  { header: 'Discount (GH₵)', width: 15 },
  { header: 'Delivery (GH₵)', width: 15 },
  { header: 'Total (GH₵)', width: 15 },
  { header: 'Courier Name', width: 20 },
  { header: 'Courier Phone', width: 18 },
  { header: 'Estimated Delivery', width: 22 },
  { header: 'Notes', width: 28 },
];

function orderToExportValues(order: OrderDTO) {
  const itemsSummary = order.items
    .map((item) => `${item.productName} (${item.shadeName}) x${item.quantity}`)
    .join('; ');
  const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const toCedi = (cents: number) => Math.round(cents) / 100;

  return {
    orderNumber: sanitizeSpreadsheetText(order.orderNumber),
    channel: order.channel.toUpperCase(),
    createdAt: new Date(order.createdAt).toISOString(),
    status: order.status,
    paymentMethod: order.paymentMethod.toUpperCase(),
    paymentStatus: order.paymentStatus,
    customerName: sanitizeSpreadsheetText(order.customerName),
    customerEmail: sanitizeSpreadsheetText(order.customerEmail ?? ''),
    customerPhone: sanitizeSpreadsheetText(order.customerPhone ?? ''),
    shippingAddress: sanitizeSpreadsheetText(order.shippingAddress ?? ''),
    cashierName: sanitizeSpreadsheetText(order.cashierName ?? ''),
    promoCode: sanitizeSpreadsheetText(order.promoCode ?? ''),
    itemsSummary: sanitizeSpreadsheetText(itemsSummary),
    totalUnits,
    subtotal: toCedi(order.subtotalCents),
    discount: toCedi(order.discountCents),
    shipping: toCedi(order.shippingCents),
    total: toCedi(order.totalCents),
    courierName: sanitizeSpreadsheetText(order.courierName ?? ''),
    courierPhone: sanitizeSpreadsheetText(order.courierPhone ?? ''),
    estimatedDelivery: sanitizeSpreadsheetText(order.estimatedDelivery ?? ''),
    notes: sanitizeSpreadsheetText(order.notes ?? ''),
  };
}

function buildStyledHeaderRow(headers: string[], backgroundColor = '#0F172A'): Row {
  return headers.map(
    (header): Cell => ({
      value: header,
      type: String,
      fontWeight: 'bold',
      textColor: '#FFFFFF',
      backgroundColor,
      alignVertical: 'center',
      height: 24,
    })
  );
}

function buildOrdersSheet(name: string, orders: OrderDTO[]): Sheet<FileContent> {
  const headerRow = buildStyledHeaderRow(ORDER_EXPORT_COLUMNS.map((c) => c.header));
  const dataRows: Row[] = orders.map((order) => {
    const v = orderToExportValues(order);
    return [
      { value: v.orderNumber, type: String },
      { value: v.channel, type: String },
      { value: v.createdAt, type: String },
      { value: v.status, type: String },
      { value: v.paymentMethod, type: String },
      { value: v.paymentStatus, type: String },
      { value: v.customerName, type: String },
      { value: v.customerEmail, type: String },
      { value: v.customerPhone, type: String },
      { value: v.shippingAddress, type: String },
      { value: v.cashierName, type: String },
      { value: v.promoCode, type: String },
      { value: v.itemsSummary, type: String },
      { value: v.totalUnits, type: Number },
      { value: v.subtotal, type: Number, format: '0.00' },
      { value: v.discount, type: Number, format: '0.00' },
      { value: v.shipping, type: Number, format: '0.00' },
      { value: v.total, type: Number, format: '0.00' },
      { value: v.courierName, type: String },
      { value: v.courierPhone, type: String },
      { value: v.estimatedDelivery, type: String },
      { value: v.notes, type: String },
    ];
  });

  const columns: NonNullable<SheetOptions<FileContent>['columns']> = ORDER_EXPORT_COLUMNS.map(
    (c) => ({ width: c.width })
  );

  return {
    sheet: name,
    data: [headerRow, ...dataRows],
    columns,
    stickyRowsCount: 1,
  };
}

export async function buildOrdersExportBuffer(
  allOrders: OrderDTO[],
  format: ExportFormat,
  channelFilter: ExportChannelFilter
): Promise<Buffer> {
  const filtered =
    channelFilter === 'all'
      ? allOrders
      : allOrders.filter((order) => order.channel === channelFilter);

  if (format === 'csv') {
    const csvRows: Array<Array<{ value: string | number | null | undefined; numeric?: boolean }>> = [
      ORDER_EXPORT_COLUMNS.map((c) => ({ value: c.header })),
      ...filtered.map((order) => {
        const v = orderToExportValues(order);
        return [
          { value: v.orderNumber },
          { value: v.channel },
          { value: v.createdAt },
          { value: v.status },
          { value: v.paymentMethod },
          { value: v.paymentStatus },
          { value: v.customerName },
          { value: v.customerEmail },
          { value: v.customerPhone },
          { value: v.shippingAddress },
          { value: v.cashierName },
          { value: v.promoCode },
          { value: v.itemsSummary },
          { value: v.totalUnits, numeric: true },
          { value: v.subtotal.toFixed(2), numeric: true },
          { value: v.discount.toFixed(2), numeric: true },
          { value: v.shipping.toFixed(2), numeric: true },
          { value: v.total.toFixed(2), numeric: true },
          { value: v.courierName },
          { value: v.courierPhone },
          { value: v.estimatedDelivery },
          { value: v.notes },
        ];
      }),
    ];
    return serializeCsvRows(csvRows);
  }

  const sheets: Sheet<FileContent>[] =
    channelFilter === 'all'
      ? [
          buildOrdersSheet('All Orders', filtered),
          buildOrdersSheet(
            'POS Orders',
            filtered.filter((o) => o.channel === 'pos')
          ),
          buildOrdersSheet(
            'Online Orders',
            filtered.filter((o) => o.channel === 'online')
          ),
        ]
      : [buildOrdersSheet(channelFilter === 'pos' ? 'POS Orders' : 'Online Orders', filtered)];

  return writeXlsxFile(sheets).toBuffer();
}

export const PRODUCT_TEMPLATE_HEADERS = [
  'name',
  'brand',
  'categorySlug',
  'description',
  'shadeName',
  'shadeHex',
  'sizeLabel',
  'price',
  'stock',
  'sku',
  'barcode',
  'imageUrl',
  'shadeImageUrl',
  'compareAtPrice',
] as const;

export async function buildProductTemplateBuffer(
  format: ExportFormat,
  categories: CatalogCategory[]
): Promise<Buffer> {
  const firstCat = categories[0]?.slug || 'lipsticks-balms';
  const secondCat = categories[1]?.slug || firstCat;

  // Rows with the same product name + brand become ONE product with several shades.
  // A SKU that already exists updates that shade (blank cells keep the current value).
  const sampleRows = [
    {
      name: 'Velvet Rose Matte Lipstick',
      brand: 'BeauTen',
      categorySlug: firstCat,
      description: 'Long-wear hydrating satin-matte lip color enriched with shea butter.',
      shadeName: 'Rosewood Glow',
      shadeHex: '#EE2D7A',
      sizeLabel: '3.8g',
      price: 120.0,
      stock: 30,
      sku: 'BT-BULK-001',
      barcode: '8901002000011',
      imageUrl: '/assets/imgs/trending-product/trending-product-thumb1_1.jpg',
      shadeImageUrl: '',
      compareAtPrice: 150.0,
    },
    {
      name: 'Velvet Rose Matte Lipstick',
      brand: 'BeauTen',
      categorySlug: '',
      description: '',
      shadeName: 'Berry Kiss',
      shadeHex: '#8E2A55',
      sizeLabel: '3.8g',
      price: 125.0,
      stock: 18,
      sku: 'BT-BULK-001B',
      barcode: '8901002000012',
      imageUrl: '',
      shadeImageUrl: '',
      compareAtPrice: 0,
    },
    {
      name: 'Luminous Silk Skin Tint',
      brand: 'BeauTen',
      categorySlug: secondCat,
      description: 'Breathable radiant skin tint with buildable medium coverage.',
      shadeName: 'Golden Amber',
      shadeHex: '#C68B59',
      sizeLabel: '30ml',
      price: 185.5,
      stock: 20,
      sku: 'BT-BULK-002',
      barcode: '8901002000028',
      imageUrl: '/assets/imgs/trending-product/trending-product-thumb1_2.jpg',
      shadeImageUrl: '',
      compareAtPrice: 0,
    },
  ];

  if (format === 'csv') {
    const csvRows: Array<Array<{ value: string | number; numeric?: boolean }>> = [
      PRODUCT_TEMPLATE_HEADERS.map((h) => ({ value: h })),
      ...sampleRows.map((r) => [
        { value: r.name },
        { value: r.brand },
        { value: r.categorySlug },
        { value: r.description },
        { value: r.shadeName },
        { value: r.shadeHex },
        { value: r.sizeLabel },
        { value: r.price.toFixed(2), numeric: true },
        { value: r.stock, numeric: true },
        { value: r.sku },
        { value: r.barcode },
        { value: r.imageUrl },
        { value: r.shadeImageUrl },
        { value: r.compareAtPrice ? r.compareAtPrice.toFixed(2) : '', numeric: true },
      ]),
    ];
    return serializeCsvRows(csvRows);
  }

  const productColumns: NonNullable<SheetOptions<FileContent>['columns']> = [
    { width: 28 },
    { width: 16 },
    { width: 24 },
    { width: 44 },
    { width: 18 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 10 },
    { width: 18 },
    { width: 18 },
    { width: 42 },
    { width: 42 },
    { width: 14 },
  ];

  const productData: Row[] = [
    buildStyledHeaderRow([...PRODUCT_TEMPLATE_HEADERS]),
    ...sampleRows.map(
      (r): Row => [
        { value: r.name, type: String },
        { value: r.brand, type: String },
        { value: r.categorySlug, type: String },
        { value: r.description, type: String },
        { value: r.shadeName, type: String },
        { value: r.shadeHex, type: String },
        { value: r.sizeLabel, type: String },
        { value: r.price, type: Number, format: '0.00' },
        { value: r.stock, type: Number },
        { value: r.sku, type: String },
        { value: r.barcode, type: String },
        { value: r.imageUrl, type: String },
        { value: r.shadeImageUrl, type: String },
        r.compareAtPrice
          ? { value: r.compareAtPrice, type: Number, format: '0.00' }
          : { value: '', type: String },
      ]
    ),
  ];

  const categoryData: Row[] = [
    buildStyledHeaderRow(['categorySlug', 'Category Name'], '#EE2D7A'),
    ...categories.map(
      (c): Row => [
        { value: sanitizeSpreadsheetText(c.slug), type: String },
        { value: sanitizeSpreadsheetText(c.name), type: String },
      ]
    ),
  ];

  const sheets: Sheet<FileContent>[] = [
    {
      sheet: 'Products Import',
      data: productData,
      columns: productColumns,
      stickyRowsCount: 1,
    },
    {
      sheet: 'Valid Categories',
      data: categoryData,
      columns: [{ width: 28 }, { width: 28 }],
      stickyRowsCount: 1,
    },
  ];

  return writeXlsxFile(sheets).toBuffer();
}

export interface ParsedProductImportRow {
  rowNumber: number;
  raw: Record<string, string>;
}

const HEADER_ALIASES: Record<string, string> = {
  name: 'name',
  productname: 'name',
  title: 'name',
  brand: 'brand',
  categoryslug: 'categorySlug',
  category: 'categorySlug',
  categoryname: 'categorySlug',
  description: 'description',
  desc: 'description',
  shadename: 'shadeName',
  shade: 'shadeName',
  variant: 'shadeName',
  color: 'shadeName',
  shadehex: 'shadeHex',
  hex: 'shadeHex',
  colorhex: 'shadeHex',
  sizelabel: 'sizeLabel',
  size: 'sizeLabel',
  price: 'price',
  priceghs: 'price',
  pricecedis: 'price',
  unitprice: 'price',
  pricecents: 'priceCents',
  stock: 'stock',
  qty: 'stock',
  quantity: 'stock',
  openingstock: 'stock',
  sku: 'sku',
  barcode: 'barcode',
  ean: 'barcode',
  imageurl: 'imageUrl',
  image: 'imageUrl',
  shadeimageurl: 'shadeImageUrl',
  shadeimage: 'shadeImageUrl',
  shadephoto: 'shadeImageUrl',
  compareatprice: 'compareAtPrice',
  wasprice: 'compareAtPrice',
  compareat: 'compareAtPrice',
};

function normalizeHeaderName(raw: string): string {
  const compact = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
  return HEADER_ALIASES[compact] || raw.trim();
}

function xlsxCellToString(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) {
    return val.toISOString();
  }
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return String(val).trim();
  }
  return '';
}

export async function parseProductImportFile(
  fileName: string,
  buffer: Buffer
): Promise<ParsedProductImportRow[]> {
  const lower = fileName.toLowerCase();

  if (lower.endsWith('.xls')) {
    throw new Error(
      'Legacy .xls format is not supported. Please save your spreadsheet as .xlsx or .csv.'
    );
  }

  if (lower.endsWith('.csv')) {
    const matrix = parseCsvText(buffer.toString('utf8'));
    if (matrix.length < 2) {
      throw new Error('The CSV file must include a header row and at least one product row.');
    }
    const headers = matrix[0].map(normalizeHeaderName);
    const parsedRows: ParsedProductImportRow[] = [];

    for (let i = 1; i < matrix.length; i++) {
      const cells = matrix[i];
      const record: Record<string, string> = {};
      let hasAnyValue = false;
      for (let col = 0; col < headers.length; col++) {
        const key = headers[col];
        const val = (cells[col] ?? '').trim();
        if (val) hasAnyValue = true;
        if (key) record[key] = val;
      }
      if (hasAnyValue) {
        parsedRows.push({ rowNumber: i + 1, raw: record });
      }
    }
    return parsedRows;
  }

  if (lower.endsWith('.xlsx')) {
    const matrix = await readSheet(buffer);
    if (matrix.length < 2) {
      throw new Error('The Excel sheet must include a header row in row 1 and at least one product row.');
    }

    const headers = matrix[0].map((cell) => normalizeHeaderName(xlsxCellToString(cell)));
    if (headers.filter(Boolean).length === 0) {
      throw new Error('Row 1 of the Excel sheet must contain column headers.');
    }

    const parsedRows: ParsedProductImportRow[] = [];
    for (let i = 1; i < matrix.length; i++) {
      const cells = matrix[i];
      const record: Record<string, string> = {};
      let hasAnyValue = false;
      for (let col = 0; col < headers.length; col++) {
        const key = headers[col];
        if (!key) continue;
        const val = xlsxCellToString(cells[col]);
        if (val) hasAnyValue = true;
        record[key] = val;
      }
      if (hasAnyValue) {
        parsedRows.push({ rowNumber: i + 1, raw: record });
      }
    }

    return parsedRows;
  }

  throw new Error('Unsupported file type. Upload a .csv or .xlsx spreadsheet.');
}
