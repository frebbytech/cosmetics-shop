export interface SeedCategory {
  id: string;
  name: string;
  slug: string;
  subtitle: string;
  description: string;
  imageUrl: string;
}

export interface SeedCollection {
  id: string;
  name: string;
  slug: string;
  description: string;
}

export interface SeedVariant {
  id: string;
  productId: string;
  shadeName: string;
  shadeHex: string;
  sizeLabel: string;
  priceCents: number;
  compareAtPriceCents: number | null;
  stock: number;
  sku: string;
  barcode: string;
}

export interface SeedProduct {
  id: string;
  name: string;
  slug: string;
  brand: string;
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
  imageUrl: string;
  galleryUrls: string[];
  variants: SeedVariant[];
}

export interface SeedPromoCode {
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minSubtotalCents: number;
  active: boolean;
}

export interface SeedReview {
  id: string;
  productSlug: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  avatarUrl: string;
  createdAt: string;
}

export interface SeedBlogPost {
  slug: string;
  category: string;
  title: string;
  excerpt: string;
  content: string[];
  author: string;
  publishedAt: string;
  imageUrl: string;
  readTime: string;
}

export const SEED_CATEGORIES: SeedCategory[] = [
  {
    id: 'cat-1',
    name: 'Lipsticks & Balms',
    slug: 'lipsticks-balms',
    subtitle: 'Velvet Matte & Hydration',
    description: 'High-pigment matte lipsticks and botanical-rich balms crafted for all-day comfort.',
    imageUrl: '/assets/imgs/category/category-thumb1_1.jpg',
  },
  {
    id: 'cat-2',
    name: 'Foundations & Primers',
    slug: 'foundations-primers',
    subtitle: 'Seamless Skin Finish',
    description: 'Breathable cushions, radiant foundations, and pore-blurring primers for every undertone.',
    imageUrl: '/assets/imgs/category/category-thumb1_2.jpg',
  },
  {
    id: 'cat-3',
    name: 'Eye & Brow Essentials',
    slug: 'eye-brow-essentials',
    subtitle: 'Precision & Definition',
    description: 'Sculpting brow gels, long-wear kajal liners, and ergonomic lash tools.',
    imageUrl: '/assets/imgs/category/category-thumb1_3.jpg',
  },
  {
    id: 'cat-4',
    name: 'Organic Skincare',
    slug: 'organic-skincare',
    subtitle: 'Clean Botanical Glow',
    description: 'Nourishing creams, purifying masks, and hydrating facial mists with clean active botanicals.',
    imageUrl: '/assets/imgs/inner/shop/shop-thumb1_3.jpg',
  },
  {
    id: 'cat-5',
    name: 'Brightening & Serums',
    slug: 'brightening-serums',
    subtitle: 'Radiance Boosters',
    description: 'Vitamin-rich glow enhancers, exfoliating polishes, and barrier-repair oils.',
    imageUrl: '/assets/imgs/inner/featured-products/featured-products-thumb1_4.jpg',
  },
];

export const SEED_COLLECTIONS: SeedCollection[] = [
  {
    id: 'col-1',
    name: 'Glow Beyond Beauty',
    slug: 'glow-beyond-beauty',
    description: 'Signature cruelty-free color cosmetics and skin-first essentials.',
  },
  {
    id: 'col-2',
    name: 'Botanical Rituals',
    slug: 'botanical-rituals',
    description: 'Plant-powered skincare formulated for luminous, hydrated skin.',
  },
];

export const SEED_PRODUCTS: SeedProduct[] = [
  {
    id: 'prod-1',
    name: 'Luxe Matte Lipstick',
    slug: 'luxe-matte-lipstick',
    brand: 'BeauTen',
    categorySlug: 'lipsticks-balms',
    collectionSlug: 'glow-beyond-beauty',
    genderTarget: 'women',
    tag: 'Lipstick',
    badgeText: 'Bestseller',
    description:
      'Crafted with a creamy, weightless formula that glides effortlessly across your lips, delivering rich, vibrant color with a smooth velvet-matte finish that lasts from morning to night without drying.',
    ingredients:
      'Ricinus Communis Seed Oil, Simmondsia Chinensis (Jojoba) Seed Oil, Shea Butter, Vitamin E (Tocopherol), Mineral Pigments.',
    rating: 4.9,
    reviewCount: 142,
    featured: true,
    trending: true,
    bestSelling: true,
    imageUrl: '/assets/imgs/inner/product-details/product-details-thumb1_1.jpg',
    galleryUrls: [
      '/assets/imgs/inner/product-details/product-details-thumb1_1.jpg',
      '/assets/imgs/inner/product-details/product-details-thumb1_2.jpg',
      '/assets/imgs/inner/product-details/product-details-thumb1_3.jpg',
      '/assets/imgs/inner/product-details/product-details-thumb1_4.jpg',
      '/assets/imgs/inner/product-details/product-details-thumb1_5.jpg',
    ],
    variants: [
      {
        id: 'var-101',
        productId: 'prod-1',
        shadeName: 'Crimson Velvet',
        shadeHex: '#D91E48',
        sizeLabel: '3.8g',
        priceCents: 2400,
        compareAtPriceCents: 3200,
        stock: 28,
        sku: 'BT-LIP-001',
        barcode: '8901001000011',
      },
      {
        id: 'var-102',
        productId: 'prod-1',
        shadeName: 'Rosewood Nude',
        shadeHex: '#B66A6E',
        sizeLabel: '3.8g',
        priceCents: 2400,
        compareAtPriceCents: 3200,
        stock: 19,
        sku: 'BT-LIP-002',
        barcode: '8901001000028',
      },
      {
        id: 'var-103',
        productId: 'prod-1',
        shadeName: 'Berry Noir',
        shadeHex: '#6F1D3A',
        sizeLabel: '3.8g',
        priceCents: 2400,
        compareAtPriceCents: 3200,
        stock: 14,
        sku: 'BT-LIP-003',
        barcode: '8901001000035',
      },
      {
        id: 'var-104',
        productId: 'prod-1',
        shadeName: 'Coral Bloom',
        shadeHex: '#EC5E65',
        sizeLabel: '3.8g',
        priceCents: 2400,
        compareAtPriceCents: null,
        stock: 9,
        sku: 'BT-LIP-004',
        barcode: '8901001000042',
      },
    ],
  },
  {
    id: 'prod-2',
    name: 'Brow Setter Shaping Gel',
    slug: 'brow-setter-shaping-gel',
    brand: 'GlowNatura',
    categorySlug: 'eye-brow-essentials',
    collectionSlug: 'glow-beyond-beauty',
    genderTarget: 'all',
    tag: 'Brows',
    badgeText: 'New',
    description:
      'A clear, flake-free sculpting gel that lifts, tames, and locks brow hairs in place all day while conditioning with panthenol and botanical peptides.',
    ingredients: 'Aqua, Panthenol (Pro-Vitamin B5), Aloe Barbadensis Leaf Juice, Glycerin, Castor Extract.',
    rating: 5.0,
    reviewCount: 135,
    featured: true,
    trending: true,
    bestSelling: true,
    imageUrl: '/assets/imgs/trending-product/trending-product-thumb1_1.jpg',
    galleryUrls: [
      '/assets/imgs/trending-product/trending-product-thumb1_1.jpg',
      '/assets/imgs/inner/shop/shop-thumb1_1.jpg',
    ],
    variants: [
      {
        id: 'var-201',
        productId: 'prod-2',
        shadeName: 'Translucent Clear',
        shadeHex: '#E5E7EB',
        sizeLabel: '7ml',
        priceCents: 1800,
        compareAtPriceCents: null,
        stock: 34,
        sku: 'BT-BRW-001',
        barcode: '8901001000059',
      },
      {
        id: 'var-202',
        productId: 'prod-2',
        shadeName: 'Warm Espresso',
        shadeHex: '#4A3228',
        sizeLabel: '7ml',
        priceCents: 1900,
        compareAtPriceCents: null,
        stock: 16,
        sku: 'BT-BRW-002',
        barcode: '8901001000066',
      },
    ],
  },
  {
    id: 'prod-3',
    name: 'Soft Line Eye Kajal',
    slug: 'soft-line-eye-kajal',
    brand: 'SkinViva',
    categorySlug: 'eye-brow-essentials',
    collectionSlug: 'glow-beyond-beauty',
    genderTarget: 'women',
    tag: 'Eyes',
    badgeText: null,
    description:
      'Ultra-creamy, smudge-proof kajal liner enriched with chamomile oil for sensitive eyes. Glides in a single stroke for sharp definition or smoky blending.',
    ingredients: 'Hydrogenated Jojoba Oil, Chamomile Extract, Iron Oxides, Carnauba Wax.',
    rating: 4.8,
    reviewCount: 98,
    featured: false,
    trending: true,
    bestSelling: false,
    imageUrl: '/assets/imgs/trending-product/trending-product-thumb1_2.jpg',
    galleryUrls: [
      '/assets/imgs/trending-product/trending-product-thumb1_2.jpg',
      '/assets/imgs/inner/shop/shop-thumb1_2.jpg',
    ],
    variants: [
      {
        id: 'var-301',
        productId: 'prod-3',
        shadeName: 'Obsidian Black',
        shadeHex: '#111111',
        sizeLabel: '1.2g',
        priceCents: 1500,
        compareAtPriceCents: null,
        stock: 42,
        sku: 'BT-EYE-001',
        barcode: '8901001000073',
      },
      {
        id: 'var-302',
        productId: 'prod-3',
        shadeName: 'Deep Cocoa',
        shadeHex: '#5C3A21',
        sizeLabel: '1.2g',
        priceCents: 1500,
        compareAtPriceCents: null,
        stock: 21,
        sku: 'BT-EYE-002',
        barcode: '8901001000080',
      },
    ],
  },
  {
    id: 'prod-4',
    name: 'Lush Glow Cream',
    slug: 'lush-glow-cream',
    brand: 'DermaPurely',
    categorySlug: 'organic-skincare',
    collectionSlug: 'botanical-rituals',
    genderTarget: 'all',
    tag: 'Cream',
    badgeText: '-20%',
    description:
      'Deeply replenishing daily moisturizer infused with hyaluronic acid, squalane, and rosewater to plump fine lines and leave skin luminous without heaviness.',
    ingredients: 'Rosa Damascena Flower Water, Plant Squalane, Sodium Hyaluronate, Niacinamide, Ceramide NP.',
    rating: 4.9,
    reviewCount: 164,
    featured: true,
    trending: true,
    bestSelling: true,
    imageUrl: '/assets/imgs/trending-product/trending-product-thumb1_3.jpg',
    galleryUrls: [
      '/assets/imgs/trending-product/trending-product-thumb1_3.jpg',
      '/assets/imgs/inner/shop/shop-thumb1_3.jpg',
    ],
    variants: [
      {
        id: 'var-401',
        productId: 'prod-4',
        shadeName: 'Original Radiance',
        shadeHex: '#F9E4DC',
        sizeLabel: '50ml',
        priceCents: 3200,
        compareAtPriceCents: 4000,
        stock: 25,
        sku: 'BT-SKN-001',
        barcode: '8901001000097',
      },
      {
        id: 'var-402',
        productId: 'prod-4',
        shadeName: 'Travel Jar',
        shadeHex: '#F5D5C8',
        sizeLabel: '20ml',
        priceCents: 1600,
        compareAtPriceCents: 2000,
        stock: 30,
        sku: 'BT-SKN-002',
        barcode: '8901001000103',
      },
    ],
  },
  {
    id: 'prod-5',
    name: 'DreamSkin Silk Primer',
    slug: 'dreamskin-silk-primer',
    brand: 'GlowNest',
    categorySlug: 'foundations-primers',
    collectionSlug: 'glow-beyond-beauty',
    genderTarget: 'all',
    tag: 'Primer',
    badgeText: null,
    description:
      'Silicone-free blurring primer that refines texture, balances hydration, and locks makeup in place for up to 16 hours.',
    ingredients: 'Glycerin, Centella Asiatica Extract, Green Tea Leaf Water, Bamboo Silica.',
    rating: 4.8,
    reviewCount: 89,
    featured: false,
    trending: true,
    bestSelling: false,
    imageUrl: '/assets/imgs/trending-product/trending-product-thumb1_5.jpg',
    galleryUrls: [
      '/assets/imgs/trending-product/trending-product-thumb1_5.jpg',
      '/assets/imgs/inner/shop/shop-thumb1_5.jpg',
    ],
    variants: [
      {
        id: 'var-501',
        productId: 'prod-5',
        shadeName: 'Soft Rose Blur',
        shadeHex: '#F3D2D8',
        sizeLabel: '30ml',
        priceCents: 2800,
        compareAtPriceCents: null,
        stock: 22,
        sku: 'BT-FND-001',
        barcode: '8901001000110',
      },
    ],
  },
  {
    id: 'prod-6',
    name: 'Fresh Dew Face Mist',
    slug: 'fresh-dew-face-mist',
    brand: 'EarthEssence',
    categorySlug: 'organic-skincare',
    collectionSlug: 'botanical-rituals',
    genderTarget: 'all',
    tag: 'Mist',
    badgeText: 'New',
    description:
      'Micro-fine botanical toning mist with cucumber distillate, rosehip, and electrolyte minerals for instant skin refreshment anytime.',
    ingredients: 'Cucumis Sativus Fruit Water, Rosa Canina Extract, Magnesium PCA, Aloe Vera.',
    rating: 4.7,
    reviewCount: 76,
    featured: false,
    trending: true,
    bestSelling: false,
    imageUrl: '/assets/imgs/trending-product/trending-product-thumb1_6.jpg',
    galleryUrls: [
      '/assets/imgs/trending-product/trending-product-thumb1_6.jpg',
      '/assets/imgs/inner/shop/shop-thumb1_6.jpg',
    ],
    variants: [
      {
        id: 'var-601',
        productId: 'prod-6',
        shadeName: 'Botanical Dew',
        shadeHex: '#D8EFE8',
        sizeLabel: '100ml',
        priceCents: 2100,
        compareAtPriceCents: null,
        stock: 18,
        sku: 'BT-SKN-003',
        barcode: '8901001000127',
      },
    ],
  },
  {
    id: 'prod-7',
    name: 'Velvet Dew Cushion Compact',
    slug: 'velvet-dew-cushion-compact',
    brand: 'BeauTen',
    categorySlug: 'foundations-primers',
    collectionSlug: 'glow-beyond-beauty',
    genderTarget: 'women',
    tag: 'Foundation',
    badgeText: 'Top Rated',
    description:
      'Buildable second-skin cushion foundation with SPF 35 mineral protection and luminous velvet finish.',
    ingredients: 'Zinc Oxide, Niacinamide, Lotus Flower Extract, Squalane, Mineral Pigments.',
    rating: 5.0,
    reviewCount: 210,
    featured: true,
    trending: false,
    bestSelling: true,
    imageUrl: '/assets/imgs/best-selling-products/best-selling-products1_1.jpg',
    galleryUrls: [
      '/assets/imgs/best-selling-products/best-selling-products1_1.jpg',
      '/assets/imgs/inner/shop/shop-thumb1_4.jpg',
    ],
    variants: [
      {
        id: 'var-701',
        productId: 'prod-7',
        shadeName: '01 Porcelain Ivory',
        shadeHex: '#F3D6C6',
        sizeLabel: '15g',
        priceCents: 3800,
        compareAtPriceCents: 4500,
        stock: 15,
        sku: 'BT-FND-002',
        barcode: '8901001000134',
      },
      {
        id: 'var-702',
        productId: 'prod-7',
        shadeName: '02 Golden Honey',
        shadeHex: '#D4A07A',
        sizeLabel: '15g',
        priceCents: 3800,
        compareAtPriceCents: 4500,
        stock: 20,
        sku: 'BT-FND-003',
        barcode: '8901001000141',
      },
      {
        id: 'var-703',
        productId: 'prod-7',
        shadeName: '03 Rich Amber',
        shadeHex: '#8D5534',
        sizeLabel: '15g',
        priceCents: 3800,
        compareAtPriceCents: 4500,
        stock: 12,
        sku: 'BT-FND-004',
        barcode: '8901001000158',
      },
    ],
  },
  {
    id: 'prod-8',
    name: 'Radiant Pearl Foundation',
    slug: 'radiant-pearl-foundation',
    brand: 'SkinViva',
    categorySlug: 'foundations-primers',
    collectionSlug: 'glow-beyond-beauty',
    genderTarget: 'all',
    tag: 'Foundation',
    badgeText: null,
    description:
      'Weightless liquid foundation infused with pearl light-reflecting minerals and hyaluronic hydration for seamless medium-to-full coverage.',
    ingredients: 'Hydrolyzed Pearl, Hyaluronic Acid, Vitamin C Ester, Meadowfoam Seed Oil.',
    rating: 4.9,
    reviewCount: 118,
    featured: false,
    trending: false,
    bestSelling: true,
    imageUrl: '/assets/imgs/best-selling-products/best-selling-products1_2.jpg',
    galleryUrls: ['/assets/imgs/best-selling-products/best-selling-products1_2.jpg'],
    variants: [
      {
        id: 'var-801',
        productId: 'prod-8',
        shadeName: 'Warm Sand',
        shadeHex: '#DFB695',
        sizeLabel: '30ml',
        priceCents: 3600,
        compareAtPriceCents: null,
        stock: 17,
        sku: 'BT-FND-005',
        barcode: '8901001000165',
      },
      {
        id: 'var-802',
        productId: 'prod-8',
        shadeName: 'Deep Espresso',
        shadeHex: '#5A3525',
        sizeLabel: '30ml',
        priceCents: 3600,
        compareAtPriceCents: null,
        stock: 11,
        sku: 'BT-FND-006',
        barcode: '8901001000172',
      },
    ],
  },
  {
    id: 'prod-9',
    name: 'PureBloom Lip Balm',
    slug: 'purebloom-lip-balm',
    brand: 'EarthEssence',
    categorySlug: 'lipsticks-balms',
    collectionSlug: 'botanical-rituals',
    genderTarget: 'all',
    tag: 'Lip Care',
    badgeText: null,
    description:
      'Sheer tinted botanical balm packed with mango butter, camellia oil, and rosehip peptides to restore dry lips overnight or under lipstick.',
    ingredients: 'Mangifera Indica Seed Butter, Camellia Japonica Seed Oil, Beeswax Alternative, Rosehip Oil.',
    rating: 4.9,
    reviewCount: 152,
    featured: false,
    trending: false,
    bestSelling: true,
    imageUrl: '/assets/imgs/best-selling-products/best-selling-products1_3.jpg',
    galleryUrls: ['/assets/imgs/best-selling-products/best-selling-products1_3.jpg'],
    variants: [
      {
        id: 'var-901',
        productId: 'prod-9',
        shadeName: 'Petal Tint',
        shadeHex: '#F29BB2',
        sizeLabel: '10g',
        priceCents: 1400,
        compareAtPriceCents: null,
        stock: 38,
        sku: 'BT-LIP-005',
        barcode: '8901001000189',
      },
      {
        id: 'var-902',
        productId: 'prod-9',
        shadeName: 'Unscented Clear',
        shadeHex: '#F7E7DA',
        sizeLabel: '10g',
        priceCents: 1400,
        compareAtPriceCents: null,
        stock: 29,
        sku: 'BT-LIP-006',
        barcode: '8901001000196',
      },
    ],
  },
  {
    id: 'prod-10',
    name: 'ClayPurify Detox Mask',
    slug: 'claypurify-detox-mask',
    brand: 'DermaPurely',
    categorySlug: 'organic-skincare',
    collectionSlug: 'botanical-rituals',
    genderTarget: 'men',
    tag: 'Mask',
    badgeText: 'Clean Beauty',
    description:
      'French pink and kaolin clay treatment that draws out impurities, minimizes pores, and calms redness without stripping moisture.',
    ingredients: 'Kaolin, Montmorillonite, Oat Kernel Flour, Licorice Root Extract.',
    rating: 4.8,
    reviewCount: 84,
    featured: true,
    trending: false,
    bestSelling: false,
    imageUrl: '/assets/imgs/inner/featured-products/featured-products-thumb1_1.jpg',
    galleryUrls: ['/assets/imgs/inner/featured-products/featured-products-thumb1_1.jpg'],
    variants: [
      {
        id: 'var-1001',
        productId: 'prod-10',
        shadeName: 'Rose Kaolin',
        shadeHex: '#E7B5B8',
        sizeLabel: '75ml',
        priceCents: 2600,
        compareAtPriceCents: null,
        stock: 14,
        sku: 'BT-SKN-004',
        barcode: '8901001000202',
      },
    ],
  },
  {
    id: 'prod-11',
    name: 'Crystal Peel Polish',
    slug: 'crystal-peel-polish',
    brand: 'GlowNatura',
    categorySlug: 'brightening-serums',
    collectionSlug: 'botanical-rituals',
    genderTarget: 'all',
    tag: 'Exfoliant',
    badgeText: null,
    description:
      'Gentle AHA/PHA enzyme resurfacing polish with hibiscus flower acids for immediate glassy smoothness.',
    ingredients: 'Gluconolactone (PHA), Hibiscus Sabdariffa Flower Extract, Papaya Enzyme, Glycerin.',
    rating: 4.9,
    reviewCount: 73,
    featured: true,
    trending: false,
    bestSelling: false,
    imageUrl: '/assets/imgs/inner/featured-products/featured-products-thumb1_3.jpg',
    galleryUrls: ['/assets/imgs/inner/featured-products/featured-products-thumb1_3.jpg'],
    variants: [
      {
        id: 'var-1101',
        productId: 'prod-11',
        shadeName: 'Hibiscus Glow',
        shadeHex: '#E97C9B',
        sizeLabel: '50ml',
        priceCents: 2900,
        compareAtPriceCents: null,
        stock: 22,
        sku: 'BT-SRM-001',
        barcode: '8901001000219',
      },
    ],
  },
  {
    id: 'prod-12',
    name: 'SilkSkin Repair Oil',
    slug: 'silkskin-repair-oil',
    brand: 'EarthEssence',
    categorySlug: 'brightening-serums',
    collectionSlug: 'botanical-rituals',
    genderTarget: 'all',
    tag: 'Facial Oil',
    badgeText: 'Limited',
    description:
      'Cold-pressed sea buckthorn, marula, and bakuchiol facial oil that strengthens skin barrier overnight for a supple morning glow.',
    ingredients: 'Sclerocarya Birrea (Marula) Seed Oil, Bakuchiol, Hippophae Rhamnoides Oil, Tocopherol.',
    rating: 5.0,
    reviewCount: 112,
    featured: true,
    trending: true,
    bestSelling: true,
    imageUrl: '/assets/imgs/inner/featured-products/featured-products-thumb1_4.jpg',
    galleryUrls: ['/assets/imgs/inner/featured-products/featured-products-thumb1_4.jpg'],
    variants: [
      {
        id: 'var-1201',
        productId: 'prod-12',
        shadeName: 'Golden Amber',
        shadeHex: '#DF9A3E',
        sizeLabel: '30ml',
        priceCents: 4200,
        compareAtPriceCents: 4800,
        stock: 11,
        sku: 'BT-SRM-002',
        barcode: '8901001000226',
      },
    ],
  },
];

export const SEED_PROMO_CODES: SeedPromoCode[] = [
  {
    code: 'GLOW25',
    discountType: 'percentage',
    discountValue: 25,
    minSubtotalCents: 3000,
    active: true,
  },
  {
    code: 'BEAUTEN10',
    discountType: 'fixed',
    discountValue: 1000,
    minSubtotalCents: 2500,
    active: true,
  },
];

export const SEED_REVIEWS: SeedReview[] = [
  {
    id: 'rev-1',
    productSlug: 'luxe-matte-lipstick',
    authorName: 'Nusrat Jahan',
    rating: 5,
    title: 'Velvet comfort without dryness',
    comment: 'Stays put through coffee and meetings, and Crimson Velvet flatters warm and neutral undertones alike.',
    avatarUrl: '/assets/imgs/inner/product-details/image-1.png',
    createdAt: '2026-10-13',
  },
  {
    id: 'rev-2',
    productSlug: 'luxe-matte-lipstick',
    authorName: 'Sofia Rahman',
    rating: 5,
    title: 'True one-swipe pigment',
    comment: 'Rosewood Nude has become my daily staple. Smooth glide and subtle botanical scent.',
    avatarUrl: '/assets/imgs/inner/product-details/image-2.png',
    createdAt: '2026-11-02',
  },
  {
    id: 'rev-3',
    productSlug: 'velvet-dew-cushion-compact',
    authorName: 'Sabrina Alam',
    rating: 5,
    title: 'Looks just like healthy skin',
    comment: 'Zero caking around the nose and lasts nicely in humid weather.',
    avatarUrl: '/assets/imgs/inner/product-details/image-3.png',
    createdAt: '2026-11-18',
  },
];

export const SEED_BLOG_POSTS: SeedBlogPost[] = [
  {
    slug: 'makeup-mistakes-you-didnt-know-you-were-making',
    category: 'Makeup Tips',
    title: 'Makeup Mistakes You Didn’t Know You Were Making',
    excerpt: 'Small shifts in skin prep, shade layering, and brush placement transform how long your base lasts.',
    content: [
      'Most cakey foundation issues start before makeup even touches your skin. Skipping three minutes of hydration absorption causes pigments to cling to dry patches.',
      'Warm cream blushes and matte lipsticks on the back of your hand before tapping them in with a damp sponge or fingertip for seamless edges.',
    ],
    author: 'Benjamin Cole',
    publishedAt: 'Sep 20, 2026',
    imageUrl: '/assets/imgs/blog/blog-thumb1_1.jpg',
    readTime: '4 min read',
  },
  {
    slug: 'how-to-prep-your-skin-before-applying-makeup',
    category: 'Skincare',
    title: 'How to Prep Your Skin Before Applying Makeup',
    excerpt: 'A three-step botanical barrier routine that keeps cushions and liquid foundations fresh for 12+ hours.',
    content: [
      'Start with a fine hydrating mist like Fresh Dew Face Mist on freshly cleansed skin to boost humectant absorption.',
      'Seal moisture with a pea-sized veil of Lush Glow Cream, then apply DreamSkin Silk Primer strictly along the T-zone and cheeks.',
    ],
    author: 'Leena Priya',
    publishedAt: 'Oct 08, 2026',
    imageUrl: '/assets/imgs/blog/blog-thumb1_2.jpg',
    readTime: '5 min read',
  },
  {
    slug: 'beginners-guide-to-contouring-and-highlighting',
    category: 'Artistry',
    title: 'Beginner’s Guide to Contouring and Highlighting',
    excerpt: 'Soft sculpted light placement tailored to your natural bone structure without harsh lines.',
    content: [
      'Choose a cool-neutral shadow tone only two shades deeper than your skin tone so definition reads like natural shadow.',
      'Press SilkSkin Repair Oil lightly onto cheekbones over foundation for a lit-from-within editorial sheen.',
    ],
    author: 'Nusrat Jahan',
    publishedAt: 'Nov 12, 2026',
    imageUrl: '/assets/imgs/blog/blog-thumb1_3.jpg',
    readTime: '4 min read',
  },
];

export const SEED_TESTIMONIALS = [
  {
    id: 'test-1',
    name: 'Nusrat Jahan',
    role: 'Product Designer',
    quote: 'I am so happy to find a cruelty-free brand that actually works. My skin feels soft, calm, and hydrated all day.',
    bgImage: '/assets/imgs/testimonials/testimonial-thumb1_1.jpg',
    avatar: '/assets/imgs/hero/hero-rating-user2_1.png',
    productImage: '/assets/imgs/best-selling-products/best-selling-products1_3.jpg',
    variant: 'dark' as const,
  },
  {
    id: 'test-2',
    name: 'Sofia Rahman',
    role: 'Editorial Stylist',
    quote: 'The textures enhance natural features without feeling heavy or artificial. Luxe Matte Lipstick never flakes.',
    bgImage: '/assets/imgs/testimonials/testimonial-thumb1_2.jpg',
    avatar: '/assets/imgs/hero/hero-rating-user2_2.png',
    productImage: '/assets/imgs/best-selling-products/best-selling-products1_5.jpg',
    variant: 'light' as const,
  },
  {
    id: 'test-3',
    name: 'Sabrina Alam',
    role: 'Beauty Editor',
    quote: 'I have tried countless beauty brands, yet nothing compares to the silky, breathable finish of BeauTen Cushion.',
    bgImage: '/assets/imgs/testimonials/testimonial-thumb1_3.jpg',
    avatar: '/assets/imgs/hero/hero-rating-user2_3.png',
    productImage: '/assets/imgs/best-selling-products/best-selling-products1_1.jpg',
    variant: 'dark' as const,
  },
];
