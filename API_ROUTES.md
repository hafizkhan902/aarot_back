# Aarot Wholesale Backend — Complete API Routes Reference

- **Base URL**: `http://localhost:3000/api/v1` (configured via `app.setGlobalPrefix('api/v1')` in `src/main.ts`)
- **Swagger / OpenAPI UI**: `http://localhost:3000/docs`
- **Authentication**: Bearer JWT token in header:
  ```http
  Authorization: Bearer <accessToken>
  ```
- **Validation**: Global `ValidationPipe` with `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true` (unknown request fields are rejected with `400 Bad Request`; invalid MongoDB `ObjectId` route parameters are rejected by `ParseObjectIdPipe` with `400 Bad Request`).

---

## Enums & Shared Data Models

### Enums
- **`Role`**: `'admin' | 'buyer' | 'seller'`
- **`BuyerStatus`**: `'pending' | 'approved' | 'rejected' | 'suspended'`
- **`OrderStatus`**: `'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled'`
- **`Sector`**: `'khaddo' | 'bostro' | 'basosthan'`

### Shared Schemas & Response Models

#### `PaginationMeta`
```ts
{
  page: number;       // >= 1 (default 1)
  limit: number;      // 1..100 (default 20)
  total: number;
  totalPages: number; // >= 1
}
```

#### `Address` / `AddressDto`
```ts
{
  street: string;
  city: string;
  state?: string;
  postalCode: string;
  country: string;
}
```

#### `PricingTier` / `PricingTierDto`
```ts
{
  minQuantity: number;  // integer >= 1 (and >= product.moq)
  maxQuantity?: number; // integer >= minQuantity; omit for open-ended highest tier
  unitPrice: number;    // >= 0 (up to 2 decimal places)
}
```

#### `User`
```ts
{
  _id: string;
  email: string;
  fullName: string;
  role: 'admin' | 'buyer' | 'seller';
  companyName: string;
  taxId?: string;
  phone?: string;
  shippingAddress?: Address;
  buyerStatus: 'pending' | 'approved' | 'rejected' | 'suspended';
  sellerId?: string | null;
  canEditProducts: boolean;
  createdAt: string;
  updatedAt: string;
}
```
*(Note: `password` has `select: false` and is stripped from auth responses.)*

#### `Seller` *(Admin-only & linked seller portal; never returned on public/buyer endpoints)*
```ts
{
  _id: string;
  companyName: string;
  contactName: string;
  email?: string;
  phone: string;
  taxId?: string;
  address?: Address;
  notes?: string;
  isActive: boolean;
  account?: {
    _id: string;
    email: string;
    fullName: string;
    role: 'seller';
    buyerStatus: string;
    sellerId: string;
    canEditProducts: boolean;
  } | string | null;
  canEditProducts: boolean;
  createdAt: string;
  updatedAt: string;
}
```

#### `SellerInsights`
```ts
{
  seller: Seller;
  account: Seller['account'] | null;
  user: Seller['account'] | null;
  canEditProducts: boolean;
  productCount: number;
  activeProductCount: number;
  totalOrders: number;
  totalUnitsSold: number;
  totalRevenue: number;
  products: AdminProduct[];
  recentOrders: SellerOrder[];
}
```

#### `Category`
```ts
{
  _id: string;
  name: string;
  slug: string;
  sector: 'khaddo' | 'bostro' | 'basosthan';
  description?: string;
  parentCategory?: { _id: string; name: string; slug: string; sector?: 'khaddo' | 'bostro' | 'basosthan' } | string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
```

#### `PublicProduct` *(Seller & cost fields excluded)*
```ts
{
  _id: string;
  sku: string;
  name: string;
  slug: string;
  description?: string;
  category: { _id: string; name: string; slug: string; sector?: 'khaddo' | 'bostro' | 'basosthan' } | string;
  sector: 'khaddo' | 'bostro' | 'basosthan';
  unit: string;
  packSize: number;
  moq: number;
  orderIncrement: number;
  basePrice: number;
  pricingTiers: PricingTier[];
  stockQuantity: number;
  images: string[];
  tags: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
```

#### `AdminProduct` *(Includes internal seller & cost fields)*
```ts
PublicProduct & {
  seller?: Seller | { _id: string; companyName: string; contactName: string; phone: string; email?: string } | null;
  sellerSku?: string;
  costPrice?: number;
  internalNotes?: string;
}
```

#### `PriceQuoteResponse`
```ts
{
  productId: string;
  sku: string;
  name: string;
  unit: string;
  moq: number;
  orderIncrement: number;
  stockAvailable: number;
  inStock: boolean;
  quantity: number;
  baseUnitPrice: number;
  unitPrice: number;
  lineTotal: number;
  savingsPerUnit: number;
  totalSavings: number;
  appliedTier: PricingTier | null;
}
```

#### `CartResponse`
```ts
{
  _id: string;
  user: string;
  items: Array<{
    product: {
      _id: string;
      sku: string;
      name: string;
      slug: string;
      unit: string;
      packSize: number;
      moq: number;
      orderIncrement: number;
      basePrice: number;
      pricingTiers: PricingTier[];
      stockQuantity: number;
      images: string[];
      isActive: boolean;
    };
    quantity: number;
    unitPrice: number;
    baseUnitPrice: number;
    lineTotal: number;
    savingsPerUnit: number;
    totalSavings: number;
    appliedTier: PricingTier | null;
    moqValid: boolean;
    stockSufficient: boolean;
  }>;
  summary: {
    itemCount: number;
    totalQuantity: number;
    subtotal: number;
    totalSavings: number;
    canCheckout: boolean;
  };
}
```

#### `BuyerOrder` *(Internal `items.seller` and `items.costPrice` stripped)*
```ts
{
  _id: string;
  orderNumber: string;
  buyer: string;
  items: Array<{
    product: string;
    sku: string;
    name: string;
    unit: string;
    packSize: number;
    moq: number;
    quantity: number;
    baseUnitPrice: number;
    appliedUnitPrice: number;
    lineTotal: number;
    savings: number;
    appliedTier: PricingTier | null;
  }>;
  subtotal: number;
  totalSavings: number;
  shippingFee: number;
  totalAmount: number;
  status: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  shippingAddress: Address;
  poNumber?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
```

#### `AdminOrder` *(Includes populated `buyer`, `items.seller`, and `items.costPrice`)*
```ts
{
  _id: string;
  orderNumber: string;
  buyer: {
    _id: string;
    fullName: string;
    email: string;
    companyName: string;
    phone?: string;
    taxId?: string;
  };
  items: Array<{
    product: string;
    sku: string;
    name: string;
    unit: string;
    packSize: number;
    moq: number;
    quantity: number;
    baseUnitPrice: number;
    appliedUnitPrice: number;
    lineTotal: number;
    savings: number;
    appliedTier: PricingTier | null;
    seller?: Seller | { _id: string; companyName: string; contactName: string; phone: string; email?: string } | null;
    costPrice?: number;
  }>;
  subtotal: number;
  totalSavings: number;
  shippingFee: number;
  totalAmount: number;
  status: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  shippingAddress: Address;
  poNumber?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
```

#### `SiteSettings`
```ts
{
  _id: string;
  key: 'default';
  siteName: string;
  tagline: string;
  logoUrl?: string;
  faviconUrl?: string;
  announcementBar?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  heroImageUrl?: string;
  heroCtaText?: string;
  heroCtaLink?: string;
  banners: Array<{
    title: string;
    subtitle?: string;
    imageUrl: string;
    linkUrl?: string;
    isActive: boolean;
  }>;
  contactEmail?: string;
  contactPhone?: string;
  supportHours?: string;
  businessAddress?: Address;
  socialLinks?: {
    facebook?: string;
    instagram?: string;
    linkedin?: string;
    whatsapp?: string;
  };
  currencyCode: string;
  currencySymbol: string;
  defaultShippingFee: number;
  freeShippingThreshold?: number;
  aboutUs?: string;
  termsAndConditions?: string;
  privacyPolicy?: string;
  footerText?: string;
  maintenanceMode: boolean;
  createdAt: string;
  updatedAt: string;
}
```

#### `DeleteResponse`
```ts
{
  deleted: true;
  id: string;
}
```

---

## 1. Health (`src/app.controller.ts`)

| Method | Route | Access | Request Type | Response Model |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/health` | Public | None | `{ status: 'ok', service: 'aarot-wholesale-backend', timestamp: string }` |

---

## 2. Auth (`src/modules/auth/auth.controller.ts`)

| Method | Route | Access | Request Type | Response Model |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public (registers `buyer` only) | **Body (`RegisterDto`)**: `{ email: string, password: string (min 8), fullName: string, companyName: string, taxId?: string, phone?: string, shippingAddress?: AddressDto }` | `{ accessToken: string, user: User }` |
| `POST` | `/api/v1/auth/login` | Public (`buyer` & `admin`) | **Body (`LoginDto`)**: `{ email: string, password: string }` | `{ accessToken: string, user: User }` |

---

## 3. Sectors — Khaddo, Bostro, Basosthan (`src/modules/sectors/sectors.controller.ts`)

| Method | Route | Access | Request Type | Response Model |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/sectors` | Public | None | `Array<{ slug: 'khaddo' \| 'bostro' \| 'basosthan', name: string, label: string, description: string, categoryCount: number, productCount: number }>` |
| `GET` | `/api/v1/sectors/:slug` | Public | **Param**: `slug: 'khaddo' \| 'bostro' \| 'basosthan'`<br>**Query (`ProductQueryDto`)**: `{ page?, limit?, search?, category?, maxMoq?, minPrice?, maxPrice?, inStockOnly? }` | `{ sector: { slug, name, label, description }, categories: Category[], products: { items: PublicProduct[], meta: PaginationMeta } }` |

---

## 3b. Public Website Settings (`src/modules/site-settings/site-settings.controller.ts`)

| Method | Route | Access | Request Type | Response Model |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/site-settings` | Public | None | `SiteSettings` |

---

## 4. Users (`src/modules/users/users.controller.ts`)

| Method | Route | Access | Request Type | Response Model |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/users/me` | Authenticated (`Buyer` / `Admin`) | None | `User` |
| `PATCH` | `/api/v1/users/me` | Authenticated (`Buyer` / `Admin`) | **Body (`UpdateProfileDto`)**: `{ fullName?: string, companyName?: string, taxId?: string, phone?: string, shippingAddress?: AddressDto }` | `User` |
| `GET` | `/api/v1/users` | Authenticated (`Admin`) | **Query (`UserQueryDto`)**: `{ page?: number (>=1), limit?: number (1..100), search?: string, role?: 'admin' \| 'buyer', buyerStatus?: 'pending' \| 'approved' \| 'rejected' \| 'suspended' }` | `{ items: User[], meta: PaginationMeta }` |
| `GET` | `/api/v1/users/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)` | `User` |
| `PATCH` | `/api/v1/users/:id/status` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)`<br>**Body (`UpdateBuyerStatusDto`)**: `{ buyerStatus: 'pending' \| 'approved' \| 'rejected' \| 'suspended' }` | `User` |

---

## 5. Categories — Public & Admin (`src/modules/categories/categories.controller.ts`)

| Method | Route | Access | Request Type | Response Model |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/categories` | Public | **Query (`CategoryQueryDto`)**: `{ sector?: 'khaddo' \| 'bostro' \| 'basosthan', includeInactive?: boolean }` | `Category[]` |
| `GET` | `/api/v1/categories/:id` | Public | **Param**: `id: string (ObjectId)` | `Category` |
| `POST` | `/api/v1/categories` | Authenticated (`Admin`) | **Body (`CreateCategoryDto`)**: `{ name: string, slug?: string, sector: 'khaddo' \| 'bostro' \| 'basosthan', description?: string, parentCategory?: string (ObjectId), isActive?: boolean }` | `Category` |
| `PATCH` | `/api/v1/categories/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)`<br>**Body (`UpdateCategoryDto`)**: `Partial<CreateCategoryDto>` | `Category` |
| `DELETE` | `/api/v1/categories/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)` | `DeleteResponse` |

---

## 6. Products — Public Wholesale Catalog (`src/modules/products/products.controller.ts`)

| Method | Route | Access | Request Type | Response Model |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/products` | Public | **Query (`ProductQueryDto`)**: `{ page?: number (>=1), limit?: number (1..100), search?: string, sector?: 'khaddo' \| 'bostro' \| 'basosthan', category?: string (ObjectId), maxMoq?: number (>=1), minPrice?: number (>=0), maxPrice?: number (>=0), inStockOnly?: boolean }` | `{ items: PublicProduct[], meta: PaginationMeta }` |
| `GET` | `/api/v1/products/:id` | Public | **Param**: `id: string (ObjectId)` | `PublicProduct` |
| `GET` | `/api/v1/products/:id/quote` | Public | **Param**: `id: string (ObjectId)`<br>**Query (`PriceQuoteQueryDto`)**: `{ quantity: number (int >= 1) }` | `PriceQuoteResponse` |

---

## 7. Cart (`src/modules/cart/cart.controller.ts`)

| Method | Route | Access | Request Type | Response Model |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/cart` | Authenticated (`Buyer` / `Admin`) | None | `CartResponse` |
| `POST` | `/api/v1/cart/items` | Authenticated (`Buyer` / `Admin`) | **Body (`AddCartItemDto`)**: `{ productId: string (ObjectId), quantity: number (int >= 1) }` | `CartResponse` |
| `PATCH` | `/api/v1/cart/items/:productId` | Authenticated (`Buyer` / `Admin`) | **Param**: `productId: string (ObjectId)`<br>**Body (`UpdateCartItemDto`)**: `{ quantity: number (int >= 1) }` | `CartResponse` |
| `DELETE` | `/api/v1/cart/items/:productId` | Authenticated (`Buyer` / `Admin`) | **Param**: `productId: string (ObjectId)` | `CartResponse` |
| `DELETE` | `/api/v1/cart` | Authenticated (`Buyer` / `Admin`) | None | `CartResponse` |

---

## 8. Orders — Buyer (`src/modules/orders/orders.controller.ts`)

| Method | Route | Access | Request Type | Response Model |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/orders` | Authenticated (`Buyer` / `Admin`) | **Body (`CreateOrderDto`)**: `{ items?: Array<{ productId: string (ObjectId), quantity: number (int >= 1) }>, shippingAddress?: AddressDto, poNumber?: string, notes?: string }` | `BuyerOrder` |
| `GET` | `/api/v1/orders` | Authenticated (`Buyer` / `Admin`) | **Query (`PaginationQueryDto`)**: `{ page?: number (>=1), limit?: number (1..100), search?: string }` | `{ items: BuyerOrder[], meta: PaginationMeta }` |
| `GET` | `/api/v1/orders/:id` | Authenticated (`Buyer` / `Admin`) | **Param**: `id: string (ObjectId)` | `BuyerOrder` |
| `PATCH` | `/api/v1/orders/:id/cancel` | Authenticated (`Buyer` / `Admin`) | **Param**: `id: string (ObjectId)` | `BuyerOrder` |

---

## 9. Admin — Website Settings (`src/modules/site-settings/admin-site-settings.controller.ts`)

| Method | Route | Access | Request Type | Response Model |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/admin/site-settings` | Authenticated (`Admin`) | None | `SiteSettings` |
| `PATCH` | `/api/v1/admin/site-settings` | Authenticated (`Admin`) | **Body (`UpdateSiteSettingsDto`)**: `{ siteName?, tagline?, logoUrl?, faviconUrl?, announcementBar?, heroTitle?, heroSubtitle?, heroImageUrl?, heroCtaText?, heroCtaLink?, banners?: HeroBannerDto[], contactEmail?, contactPhone?, supportHours?, businessAddress?: AddressDto, socialLinks?: SocialLinksDto, currencyCode?, currencySymbol?, defaultShippingFee?, freeShippingThreshold?, aboutUs?, termsAndConditions?, privacyPolicy?, footerText?, maintenanceMode? }` | `SiteSettings` |
| `PUT` | `/api/v1/admin/site-settings` | Authenticated (`Admin`) | **Body (`UpdateSiteSettingsDto`)**: Same as `PATCH` above | `SiteSettings` |

---

## 10. Admin — Users (`src/modules/users/admin-users.controller.ts`)

| Method | Route | Access | Request Type | Response Model |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/admin/users` | Authenticated (`Admin`) | **Query (`UserQueryDto`)**: `{ page?: number, limit?: number, search?: string, role?: 'admin' \| 'buyer', buyerStatus?: 'pending' \| 'approved' \| 'rejected' \| 'suspended' }` | `{ items: User[], meta: PaginationMeta }` |
| `GET` | `/api/v1/admin/users/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)` | `User` |
| `PATCH` | `/api/v1/admin/users/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)`<br>**Body (`AdminUpdateUserDto`)**: `{ email?: string, fullName?: string, companyName?: string, taxId?: string, phone?: string, shippingAddress?: AddressDto, role?: 'admin' \| 'buyer' \| 'seller', buyerStatus?: 'pending' \| 'approved' \| 'rejected' \| 'suspended', sellerId?: string (ObjectId), canEditProducts?: boolean }` | `User` |
| `PUT` | `/api/v1/admin/users/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)`<br>**Body (`AdminUpdateUserDto`)**: Same as `PATCH` above | `User` |
| `PATCH` | `/api/v1/admin/users/:id/status` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)`<br>**Body (`UpdateBuyerStatusDto`)**: `{ buyerStatus: 'pending' \| 'approved' \| 'rejected' \| 'suspended' }` | `User` |
| `DELETE` | `/api/v1/admin/users/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)` | `DeleteResponse` |

---

## 11. Admin — Internal Sellers, Insights, Accounts & Permissions (`src/modules/sellers/sellers.controller.ts`, `src/modules/seller-portal/admin-sellers-insights.controller.ts`)

| Method | Route | Access | Request Type | Response Model |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/admin/sellers` | Authenticated (`Admin`) | **Body (`CreateSellerDto`)**: `{ companyName: string, contactName: string, email?: string, phone: string, taxId?: string, address?: AddressDto, notes?: string, isActive?: boolean, canEditProducts?: boolean }` | `Seller` |
| `GET` | `/api/v1/admin/sellers` | Authenticated (`Admin`) | **Query**: `PaginationQueryDto` + `{ isActive?: 'true' \| 'false' }` | `{ items: Seller[], meta: PaginationMeta }` |
| `GET` | `/api/v1/admin/sellers/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)` | `Seller` |
| `PATCH` | `/api/v1/admin/sellers/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)`<br>**Body (`UpdateSellerDto`)**: `Partial<CreateSellerDto>` | `Seller` |
| `DELETE` | `/api/v1/admin/sellers/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)` | `DeleteResponse` *(also deletes linked seller login account)* |
| `GET` | `/api/v1/admin/sellers/:id/insights` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)` | `SellerInsights` |
| `GET` | `/api/v1/admin/sellers/:id/products` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)`<br>**Query (`SellerProductQueryDto`)**: `{ page?, limit?, search?, sector?, category?, maxMoq?, minPrice?, maxPrice?, inStockOnly?, isActive? }` | `{ items: AdminProduct[], meta: PaginationMeta }` |
| `POST` | `/api/v1/admin/sellers/:id/products` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)`<br>**Body (`AssignSellerProductsDto`)**: `{ productIds: string[] (ObjectId[]) }` | `{ sellerId: string, matchedCount: number, modifiedCount: number, productCount: number, products: AdminProduct[] }` |
| `DELETE` | `/api/v1/admin/sellers/:id/products/:productId` | Authenticated (`Admin`) | **Params**: `id: string (ObjectId)`, `productId: string (ObjectId)` | `{ unassigned: true, sellerId: string, productId: string }` |
| `POST` | `/api/v1/admin/sellers/:id/account` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)`<br>**Body (`CreateSellerAccountDto`)**: `{ email: string, password: string (min 8), fullName?: string, canEditProducts?: boolean }` | `Seller` *(with populated `account`)* |
| `PATCH` | `/api/v1/admin/sellers/:id/permissions` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)`<br>**Body (`UpdateSellerPermissionsDto`)**: `{ canEditProducts: boolean }` | `Seller` *(synced with linked `User`)* |

---

## 11b. Seller Portal (`src/modules/seller-portal/seller-portal.controller.ts`)

| Method | Route | Access | Request Type | Response Model |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/seller/me` | Authenticated (`Seller`) | None | `SellerInsights` *(without admin `internalNotes`)* |
| `GET` | `/api/v1/seller/profile` | Authenticated (`Seller`) | None | `SellerInsights` *(alias for `/api/v1/seller/me`)* |
| `GET` | `/api/v1/seller/products` | Authenticated (`Seller`) | **Query (`SellerProductQueryDto`)**: `{ page?, limit?, search?, sector?, category?, maxMoq?, minPrice?, maxPrice?, inStockOnly?, isActive? }` | `{ items: Product[], meta: PaginationMeta }` *(scoped to `product.seller === user.sellerId`)* |
| `GET` | `/api/v1/seller/products/:id` | Authenticated (`Seller`) | **Param**: `id: string (ObjectId)` | `Product` *(scoped to `user.sellerId`)* |
| `PATCH` | `/api/v1/seller/products/:id` | Authenticated (`Seller`, requires `canEditProducts === true`) | **Param**: `id: string (ObjectId)`<br>**Body (`SellerUpdateProductDto`)**: `Partial<Omit<CreateProductDto, 'seller' \| 'internalNotes'>>` | `Product` *(403 if `canEditProducts !== true` or owned by another seller)* |
| `GET` | `/api/v1/seller/orders` | Authenticated (`Seller`) | **Query**: `PaginationQueryDto` + `{ status?: OrderStatus }` | `{ items: SellerOrder[], meta: PaginationMeta }` *(items filtered to this seller's items with `sellerUnits` & `sellerSubtotal`)* |

---

## 12. Admin — Categories (`src/modules/categories/admin-categories.controller.ts`)

| Method | Route | Access | Request Type | Response Model |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/admin/categories` | Authenticated (`Admin`) | **Query (`CategoryQueryDto`)**: `{ sector?: 'khaddo' \| 'bostro' \| 'basosthan', includeInactive?: boolean }` *(defaults to including inactive unless `false`)* | `Category[]` |
| `GET` | `/api/v1/admin/categories/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)` | `Category` |
| `POST` | `/api/v1/admin/categories` | Authenticated (`Admin`) | **Body (`CreateCategoryDto`)**: `{ name: string, slug?: string, sector: 'khaddo' \| 'bostro' \| 'basosthan', description?: string, parentCategory?: string (ObjectId), isActive?: boolean }` | `Category` |
| `PATCH` | `/api/v1/admin/categories/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)`<br>**Body (`UpdateCategoryDto`)**: `Partial<CreateCategoryDto>` | `Category` |
| `PUT` | `/api/v1/admin/categories/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)`<br>**Body (`UpdateCategoryDto`)**: `Partial<CreateCategoryDto>` | `Category` |
| `DELETE` | `/api/v1/admin/categories/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)` | `DeleteResponse` |

---

## 13. Admin — Products (`src/modules/products/admin-products.controller.ts`)

| Method | Route | Access | Request Type | Response Model |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/admin/products` | Authenticated (`Admin`) | **Body (`CreateProductDto`)**: `{ sku: string, name: string, slug?: string, description?: string, category: string (ObjectId), sector?: 'khaddo' \| 'bostro' \| 'basosthan' *(auto-derived from category if omitted)*, unit?: string, packSize?: number (>=1), moq: number (>=1), orderIncrement?: number (>=1), basePrice: number (>=0), pricingTiers?: PricingTierDto[], stockQuantity: number (>=0), images?: string[], tags?: string[], isActive?: boolean, seller?: string (ObjectId), sellerSku?: string, costPrice?: number (>=0), internalNotes?: string }` | `AdminProduct` |
| `GET` | `/api/v1/admin/products` | Authenticated (`Admin`) | **Query (`AdminProductQueryDto`)**: `{ page?: number, limit?: number, search?: string, sector?: 'khaddo' \| 'bostro' \| 'basosthan', category?: string (ObjectId), maxMoq?: number, minPrice?: number, maxPrice?: number, inStockOnly?: boolean, seller?: string (ObjectId), isActive?: boolean }` | `{ items: AdminProduct[], meta: PaginationMeta }` |
| `GET` | `/api/v1/admin/products/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)` | `AdminProduct` |
| `PATCH` | `/api/v1/admin/products/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)`<br>**Body (`UpdateProductDto`)**: `Partial<CreateProductDto>` | `AdminProduct` |
| `PUT` | `/api/v1/admin/products/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)`<br>**Body (`UpdateProductDto`)**: `Partial<CreateProductDto>` | `AdminProduct` |
| `DELETE` | `/api/v1/admin/products/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)` | `DeleteResponse` *(also removes product from all carts)* |

---

## 14. Admin — Orders (`src/modules/orders/admin-orders.controller.ts`)

| Method | Route | Access | Request Type | Response Model |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/admin/orders` | Authenticated (`Admin`) | **Query**: `PaginationQueryDto` + `{ status?: OrderStatus }` | `{ items: AdminOrder[], meta: PaginationMeta }` |
| `GET` | `/api/v1/admin/orders/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)` | `AdminOrder` |
| `PATCH` | `/api/v1/admin/orders/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)`<br>**Body (`AdminUpdateOrderDto`)**: `{ status?: OrderStatus, shippingFee?: number (>=0), shippingAddress?: AddressDto, poNumber?: string, notes?: string }` | `AdminOrder` |
| `PUT` | `/api/v1/admin/orders/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)`<br>**Body (`AdminUpdateOrderDto`)**: Same as `PATCH` above | `AdminOrder` |
| `PATCH` | `/api/v1/admin/orders/:id/status` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)`<br>**Body (`UpdateOrderStatusDto`)**: `{ status: 'pending' \| 'confirmed' \| 'processing' \| 'shipped' \| 'delivered' \| 'cancelled' }` | `AdminOrder` |
| `DELETE` | `/api/v1/admin/orders/:id` | Authenticated (`Admin`) | **Param**: `id: string (ObjectId)` | `DeleteResponse` *(restores stock if not already delivered/cancelled)* |
