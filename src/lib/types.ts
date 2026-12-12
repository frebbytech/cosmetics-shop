export interface CatalogCategory {
  id: number;
  name: string;
  slug: string;
  subtitle: string;
  description: string;
  imageUrl: string;
}

export interface CatalogVariant {
  id: number;
  productId: number;
  shadeName: string;
  shadeHex: string;
  sizeLabel: string;
  priceCents: number;
  compareAtPriceCents: number | null;
  stock: number;
  sku: string;
  barcode: string;
  /** Optional photo for this shade. Falls back to the product's main photo when null. */
  imageUrl: string | null;
}

export interface StockMovementDTO {
  id: number;
  variantId: number | null;
  sku: string;
  productName: string;
  shadeName: string;
  delta: number;
  stockAfter: number;
  reason: 'sale' | 'restock_cancel' | 'manual' | 'created' | 'deleted';
  note: string | null;
  userName: string | null;
  createdAt: string;
}

export interface CatalogProduct {
  id: number;
  name: string;
  slug: string;
  brand: string;
  categoryId: number | null;
  categoryName: string;
  categorySlug: string;
  collectionSlug: string;
  genderTarget: 'all' | 'women' | 'men';
  tag: string;
  badgeText: string | null;
  description: string;
  ingredients: string;
  rating: number;
  reviewCount: number;
  featured: boolean;
  trending: boolean;
  bestSelling: boolean;
  active: boolean;
  /** Draft products are hidden from the shop and POS until published. */
  draft: boolean;
  imageUrl: string;
  galleryUrls: string[];
  variants: CatalogVariant[];
}

export interface ReviewDTO {
  id: number;
  productId: number;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  avatarUrl: string;
  createdAt: string;
}

export interface OrderItemDTO {
  id: number;
  variantId: number | null;
  productName: string;
  shadeName: string;
  sku: string;
  quantity: number;
  unitPriceCents: number;
  discountCents: number;
  lineTotalCents: number;
}

export interface OrderTrackingEventDTO {
  id: number;
  orderId: number;
  status: 'pending' | 'paid' | 'processing' | 'shipped' | 'completed' | 'cancelled';
  title: string;
  note: string | null;
  courierName: string | null;
  courierPhone: string | null;
  estimatedDelivery: string | null;
  createdAt: string;
}

export interface OrderDTO {
  id: number;
  orderNumber: string;
  userId: number | null;
  cashierId: number | null;
  cashierName: string | null;
  channel: 'online' | 'pos';
  status: 'pending' | 'paid' | 'processing' | 'shipped' | 'completed' | 'cancelled';
  paymentMethod: 'cash' | 'momo' | 'card' | 'split';
  paymentStatus: 'pending' | 'paid' | 'failed';
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  shippingAddress: string | null;
  notes: string | null;
  promoCode: string | null;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  amountTenderedCents: number;
  changeDueCents: number;
  paymentReference: string | null;
  courierName?: string | null;
  courierPhone?: string | null;
  estimatedDelivery?: string | null;
  trackingNote?: string | null;
  trackingUpdatedAt?: string | null;
  trackingEvents?: OrderTrackingEventDTO[];
  createdAt: string;
  items: OrderItemDTO[];
}

export interface PromoCodeDTO {
  id: number;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minSubtotalCents: number;
  active: boolean;
}

export interface AdminUserDTO {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: 'customer' | 'cashier' | 'admin';
  active: boolean;
  createdAt: string;
}

export interface CashierShiftSummaryDTO {
  cashierId: number;
  cashierName: string;
  cashierEmail: string;
  role: 'cashier' | 'admin';
  active: boolean;
  posOrdersCount: number;
  totalPosSalesCents: number;
  cashTotalCents: number;
  momoTotalCents: number;
  cardTotalCents: number;
  splitTotalCents: number;
  totalDiscountsCents: number;
  lastSaleAt: string | null;
}

export interface ShiftSummaryDTO {
  date: string;
  startDate?: string;
  endDate?: string;
  cashierId?: number | null;
  cashierName?: string | null;
  posOrdersCount: number;
  totalPosSalesCents: number;
  cashTotalCents: number;
  momoTotalCents: number;
  cardTotalCents: number;
  splitTotalCents: number;
  totalDiscountsCents: number;
  onlineOrdersCount: number;
  onlineRevenueCents: number;
  onlinePendingCents?: number;
  onlineGrossCents?: number;
  totalMatchingCount?: number;
  recentPosOrders?: OrderDTO[];
  matchingOrders?: OrderDTO[];
}

export interface WeeklyGrowthPointDTO {
  date: string;
  label: string;
  posCents: number;
  onlineCents: number;
  totalCents: number;
  ordersCount: number;
}

export interface MonthlyGrowthPointDTO {
  monthIndex: number;
  monthKey: string;
  label: string;
  posCents: number;
  onlineCents: number;
  totalCents: number;
  ordersCount: number;
  momGrowthPct: number | null;
}

export interface SalesAnalyticsDTO {
  currentWeekStart: string;
  currentWeekEnd: string;
  currentWeekTotalCents: number;
  previousWeekTotalCents: number;
  weekGrowthPct: number | null;
  weeklySeries: WeeklyGrowthPointDTO[];
  currentYear: number;
  currentYearTotalCents: number;
  monthlySeries: MonthlyGrowthPointDTO[];
  channelSplit: {
    posRevenueCents: number;
    posOrdersCount: number;
    posAvgOrderCents: number;
    onlineRevenueCents: number;
    onlineOrdersCount: number;
    onlineAvgOrderCents: number;
    totalRevenueCents: number;
    totalOrdersCount: number;
  };
  paymentBreakdown: Array<{
    method: 'cash' | 'momo' | 'card' | 'split';
    label: string;
    totalCents: number;
    ordersCount: number;
    sharePct: number;
  }>;
  topProducts: Array<{
    productName: string;
    unitsSold: number;
    revenueCents: number;
  }>;
  topCategories: Array<{
    categoryName: string;
    unitsSold: number;
    revenueCents: number;
  }>;
}

export type AlertDispatchStatus =
  | 'sent'
  | 'disabled'
  | 'not_configured'
  | 'no_recipients'
  | 'failed';

export interface NotificationSettingsDTO {
  emailEnabled: boolean;
  smsEnabled: boolean;
  customEmails: string[];
  customPhones: string[];
  activeAdminContacts: Array<{
    id: number;
    name: string;
    email: string;
    phone: string | null;
  }>;
  gmailConfigured: boolean;
  arkeselConfigured: boolean;
  updatedAt: string;
}

export interface AdminAlertDTO {
  id: number;
  orderId: number | null;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  totalCents: number;
  itemsSummary: string;
  emailRecipients: string[];
  smsRecipients: string[];
  emailStatus: AlertDispatchStatus;
  emailDetail: string;
  smsStatus: AlertDispatchStatus;
  smsDetail: string;
  isRead: boolean;
  createdAt: string;
}
