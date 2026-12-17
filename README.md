# Aarot Wholesale E-Commerce Backend

A NestJS + MongoDB (Mongoose) REST API for a B2B wholesale e-commerce platform featuring:

- **No public wholesaler/seller signup**: Sellers/suppliers cannot create accounts. Only **Buyers** register and place orders, while the **Admin** internally manages sellers and maps products to them.
- **Hidden seller & cost metadata**: Seller contact details, `sellerSku`, `costPrice`, and `internalNotes` are stored with `select: false` in Mongoose and stripped from all public/buyer endpoints (`products`, `cart`, `orders`). Only `/api/v1/admin/*` endpoints expose them to authenticated Admins.
- **MOQ & Step Increments**: Products enforce Minimum Order Quantity (`moq`) and optional `orderIncrement` rules across price quotes, cart additions/updates, and checkout.
- **Tiered / Volume Pricing**: Products support non-overlapping quantity break tiers (`pricingTiers`) with live savings and line-total calculation.
- **Atomic Stock Reservation**: Order checkout atomically decrements inventory and rolls back if any item lacks sufficient stock, and restores stock upon cancellation.
- **Swagger / OpenAPI**: Interactive API documentation at `/docs`.

## Quick Start

1. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```

2. **Start MongoDB** (or point `MONGODB_URI` in `.env` to your MongoDB instance)
   ```bash
   docker compose up -d
   ```

3. **Install dependencies & seed sample data**
   ```bash
   npm install
   npm run seed
   ```
   Seed accounts created:
   - Admin: `admin@aarot.local` / `AdminPass123!`
   - Buyer: `buyer@acmeretail.local` / `BuyerPass123!`

4. **Run the API**
   ```bash
   npm run start:dev
   ```
   - Base API URL: `http://localhost:3000/api/v1`
   - Swagger UI: `http://localhost:3000/docs`

## Testing & Build

```bash
npm run build
npm test
```

## Key API Endpoints

| Area | Endpoint | Access | Notes |
| --- | --- | --- | --- |
| Health | `GET /api/v1/health` | Public | Service status |
| Auth | `POST /api/v1/auth/register` | Public | Creates **Buyer** account only |
| Auth | `POST /api/v1/auth/login` | Public | Returns JWT bearer token |
| Categories | `GET /api/v1/categories` | Public | Browse active categories |
| Products | `GET /api/v1/products` | Public | Wholesale catalog (seller hidden) |
| Quote | `GET /api/v1/products/:id/quote?quantity=50` | Public | Validates MOQ & returns tiered price |
| Cart | `GET/POST/PATCH/DELETE /api/v1/cart` | Buyer/Admin | Enforces MOQ & live tier pricing |
| Orders | `POST/GET /api/v1/orders` | Buyer/Admin | Cart or direct checkout (seller hidden) |
| Admin Sellers | `CRUD /api/v1/admin/sellers` | Admin | Internal seller records |
| Admin Products | `CRUD /api/v1/admin/products` | Admin | Manage products + hidden seller mapping |
| Admin Orders | `GET/PATCH /api/v1/admin/orders` | Admin | View orders with seller fulfillment info |
