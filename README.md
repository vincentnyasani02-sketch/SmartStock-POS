# SmartStock POS

**Smart Business. Smarter Inventory.**

SmartStock POS is a full-stack Inventory, Point of Sale (POS), Sales, and Safaricom M-Pesa Payment Management System built for small and medium-sized retail businesses in Kenya.

---

## Problem Statement

Many SMEs in Kenya rely on manual ledgers or disconnected tools for stock tracking, point-of-sale billing, and M-Pesa payment reconciliation. This leads to stockouts, unrecorded sales, inventory shrinkage, and slow checkout reconciliation.

## Objectives

- Centralize inventory, categories, customers, sales, and M-Pesa transactions in one secure web application.
- Enforce role-based access control (`ADMIN` and `CASHIER`).
- Guarantee atomic inventory integrity: stock is deducted **only once** after confirmed Cash checkout or verified M-Pesa Daraja callback/query success.
- Provide real-time business analytics, printable receipts, and CSV/printable reports.

---

## Technology Stack

- **Frontend:** React 19, Vite, CoreUI React (`@coreui/react`), Bootstrap 5, Chart.js (`@coreui/react-chartjs`), Axios, Redux
- **Backend:** Python 3, Django 6, Django REST Framework, SimpleJWT (with token blacklisting)
- **Database:** SQLite (development), PostgreSQL-ready ORM configuration
- **Payments:** Safaricom Daraja API (OAuth, M-Pesa Express / STK Push, STK Query, Callback handler)

---

## System Architecture

```mermaid
flowchart LR
    UI["React + CoreUI Frontend"] -->|REST + JWT| API["Django REST Framework API"]
    API --> ORM["Django ORM (SQLite / PostgreSQL)"]
    API -->|OAuth + STK Push / Query| Daraja["Safaricom Daraja API"]
    Daraja -->|HTTPS Callback via Ngrok| Callback["/api/payments/callback/"]
    Callback --> ORM
```

### Database Relationship Diagram

```mermaid
erDiagram
    User ||--|| UserProfile : has
    User ||--o{ Sale : processes
    User ||--o{ AuditLog : records
    Category ||--o{ Product : categorizes
    Supplier ||--o{ Product : supplies
    Product ||--o{ StockMovement : tracks
    Customer ||--o{ Sale : places
    Sale ||--|{ SaleItem : contains
    Product ||--o{ SaleItem : sold_in
    Sale ||--o{ MpesaPayment : paid_by
```

---

## Setup & Installation

### 1. Backend Setup (Django)

```powershell
# From project root (C:\Users\HP\SmartStock)
.venv\Scripts\python.exe -m pip install -r backend\requirements.txt

# Configure environment variables
Copy-Item backend\.env.example backend\.env

# Run migrations
.venv\Scripts\python.exe backend\manage.py migrate

# Seed sample data (Admin, Cashier, Categories, Products, Customers, Sales)
.venv\Scripts\python.exe backend\manage.py seed_smartstock

# Start Django development server
.venv\Scripts\python.exe backend\manage.py runserver 8000
```

### 2. Frontend Setup (React + CoreUI)

```powershell
# Install dependencies (if not already installed)
npm install

# Start Vite dev server
npm start
```

The frontend runs on `http://localhost:3000` (or `5173` depending on Vite port) and communicates with Django at `http://localhost:8000/api` (configurable via `VITE_API_BASE_URL`).

---

## Environment Variables (`backend/.env`)

```env
DJANGO_SECRET_KEY=change-this-in-production
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
CORS_ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173

DARAJA_ENV=sandbox
DARAJA_CONSUMER_KEY=your_daraja_consumer_key
DARAJA_CONSUMER_SECRET=your_daraja_consumer_secret
DARAJA_SHORTCODE=174379
DARAJA_PASSKEY=your_daraja_passkey
DARAJA_CALLBACK_URL=https://your-ngrok-domain.ngrok-free.app/api/payments/callback/

EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_HOST_USER=your-email@gmail.com
EMAIL_HOST_PASSWORD=your-app-password
EMAIL_USE_TLS=True
EMAIL_USE_SSL=False
DEFAULT_FROM_EMAIL=SmartStock POS <your-email@gmail.com>
```

---

## M-Pesa Daraja Sandbox Configuration

1. Create an app on the [Safaricom Developer Portal](https://developer.safaricom.co.ke/) with **Lipa Na M-Pesa Sandbox** enabled.
2. Copy `Consumer Key`, `Consumer Secret`, `Shortcode` (`174379`), and `Passkey` into `backend/.env`.
3. Expose your local Django server using **Ngrok**:
   ```powershell
   ngrok http 8000
   ```
4. Set `DARAJA_CALLBACK_URL=https://<your-ngrok-id>.ngrok-free.app/api/payments/callback/` and add the ngrok hostname to `ALLOWED_HOSTS` in `backend/.env`.
5. **Payment Reliability & Security:**
   - M-Pesa sales are created with `status = pending` and `stock_deducted = False`.
   - Stock is only deducted inside an atomic database transaction (`finalize_sale_and_deduct_stock`) when Daraja confirms `ResultCode == 0` via callback or STK Query (`/api/payments/{id}/query-status/`).
   - Duplicate callbacks are ignored safely without double-deducting inventory.

---

## Sample Accounts (from `seed_smartstock`)

| Role | Username | Password |
| :--- | :--- | :--- |
| **ADMIN** | `admin` | `Admin@1234` |
| **CASHIER** | `cashier1` | `Cashier@1234` |

*(If the database was previously seeded, `admin` / `Admin123!` may also exist; you can reset via `manage.py changepassword admin`.)*

---

## Key API Endpoints

| Module | Endpoint | Methods |
| :--- | :--- | :--- |
| Auth | `/api/accounts/login/`, `/api/accounts/logout/`, `/api/accounts/profile/`, `/api/accounts/token/refresh/` | `POST`, `GET` |
| Users & Settings | `/api/accounts/users/`, `/api/accounts/settings/`, `/api/accounts/audit-logs/` | `GET`, `POST`, `PUT`, `DELETE` |
| Inventory | `/api/inventory/products/`, `/api/inventory/categories/`, `/api/inventory/stock-movements/` | `GET`, `POST`, `PUT`, `DELETE` |
| Sales & Customers | `/api/sales/`, `/api/sales/customers/`, `/api/sales/customers/{id}/sales/` | `GET`, `POST`, `PUT` |
| M-Pesa Payments | `/api/payments/`, `/api/payments/stk-push/`, `/api/payments/callback/`, `/api/payments/{id}/query-status/` | `GET`, `POST` |
| Reports & Dashboard | `/api/reports/dashboard/`, `/api/reports/sales-chart/`, `/api/reports/sales/`, `/api/reports/inventory/`, `/api/reports/export/csv/` | `GET` |

---

## Testing

### Backend Automated Tests
```powershell
Push-Location backend
..\.venv\Scripts\python.exe manage.py test --verbosity=2
Pop-Location
```

### Frontend Production Build
```powershell
npm run build
```

---

## Presentation Guide

1. **Login & Role-Based Access:** Sign in as `admin` to show full sidebar (including Users & Settings), then optionally demonstrate `cashier1` restricted view.
2. **Inventory Management:** Search/filter products, highlight low-stock badges, add or edit a product.
3. **Point of Sale & M-Pesa STK Push:** Add items to cart, select customer, initiate M-Pesa STK Push (or Cash sale), show real-time status polling, and print the receipt.
4. **M-Pesa Payments & Sales:** Filter transactions, inspect CheckoutRequestID & M-Pesa receipt number, and reprint receipts.
5. **Dashboard & Reports:** Show Chart.js daily/weekly/monthly revenue trends, best-selling products, low-stock alerts, and export a CSV sales report.

## Known Limitations

- M-Pesa STK Push requires valid Safaricom Daraja sandbox credentials and a public HTTPS callback URL (such as Ngrok) for live phone prompts.
- SQLite is configured for local development; switch `DATABASES` in `backend/config/settings.py` to PostgreSQL for multi-terminal production deployment.

---

## Frontend Folder Structure

```text
src/
├── app/                 # Application setup, routes, and sidebar navigation
├── features/            # SmartStock screens grouped by business feature
│   ├── auth/            # Login and registration
│   ├── dashboard/       # Business overview
│   ├── pos/             # Point-of-sale checkout
│   ├── inventory/       # Products and categories
│   ├── sales/           # Sales history
│   ├── payments/        # M-Pesa transactions
│   ├── customers/       # Customer management
│   ├── reports/         # Analytics and reports
│   ├── users/           # Account administration
│   ├── settings/        # Store settings
│   └── session/         # Logout
├── layouts/             # Header, sidebar, footer, and page layout
├── shared/              # Reusable UI components
├── services/            # Axios API and authentication helpers
├── store/               # Redux application state
├── scss/                # Global styles
├── assets/              # Images and static brand assets
└── views/authentication # Password and account recovery pages
```

---

## Ngrok Development Tunnel

For local M-Pesa callback testing, use Ngrok to expose Django port 8000:

```powershell
ngrok http 8000
```

Set `DARAJA_CALLBACK_URL` in `backend/.env` to:

```text
https://<your-ngrok-domain>/api/payments/callback/
```

Ngrok inspection dashboard:

```text
http://127.0.0.1:4040
```

Django is configured to accept `.ngrok-free.app` and `.ngrok-free.dev` callback hosts.
