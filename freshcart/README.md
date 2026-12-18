# FreshCart

An online grocery store you can run for real customers: browse and search products, create an account, order with cash on delivery or online payment (Razorpay), track and cancel orders. The shop owner manages products, stock and orders in the Django admin.

- **Backend:** Django 6 + Django REST Framework, JWT sign-in, PostgreSQL (SQLite for local dev)
- **Frontend:** React 19 + Vite, React Router
- **Deploy:** Docker Compose (Postgres, Django/gunicorn, nginx, a small scheduler)

```
backend/    Django API: users, products, orders, payments
frontend/   React storefront
docker-compose.yml, .env.example   production setup
```

## 1. Run it on your computer

You need Python 3.12+ and Node 22+.

```bash
# Backend (terminal 1)
cd backend
python -m venv venv
venv\Scripts\activate            # Windows   (macOS/Linux: source venv/bin/activate)
pip install -r requirements.txt
copy .env.example .env           # macOS/Linux: cp .env.example .env
python manage.py migrate
python manage.py seed_demo       # demo categories + products (safe to re-run)
python manage.py createsuperuser # your admin login (email + password)
python manage.py runserver

# Frontend (terminal 2)
cd frontend
npm install
npm run dev                      # open http://localhost:5173
```

The dev server proxies `/api` and `/media` to Django, so there is nothing else to configure. Admin: http://127.0.0.1:8000/admin/

> Coming from the first version of this project? Delete the old `db.sqlite3` and `env/` folder. The database now uses a custom user model (email login), so it must be created fresh with `migrate`.

## 2. Put it on a server

Any Linux server with Docker works (a small VPS is enough).

```bash
cp .env.example .env
# edit .env: set DJANGO_SECRET_KEY, POSTGRES_PASSWORD, DJANGO_ALLOWED_HOSTS,
# DJANGO_CSRF_TRUSTED_ORIGINS, DJANGO_SUPERUSER_EMAIL / _PASSWORD
docker compose up -d --build
```

The shop is then on port 80. On first start the database is migrated and your admin account is created automatically.

**For a public site you must also:**

1. **Add HTTPS.** Put Caddy, Cloudflare, or your host's load balancer in front of port 80, then set `DJANGO_HTTPS=True` and `DJANGO_CSRF_TRUSTED_ORIGINS=https://yourshop.com` in `.env` and run `docker compose up -d`. Passwords and sign-in tokens must never travel over plain HTTP.
2. **Set `DJANGO_ALLOWED_HOSTS`** to your real domain(s).
3. **Back up** the `pgdata` volume (the database) and the `media` volume (product photos). Example: `docker compose exec db pg_dump -U freshcart freshcart > backup.sql`.
4. **Add email** (`EMAIL_*` in `.env`) so customers get order confirmations. Without it, emails are only printed to the server log.
5. Optionally set `DJANGO_ADMIN_URL=some-secret-path/` to move the admin off `/admin/`.

Add your first products at `/admin/` → Products. Upload a photo for each.

## 3. Online payments (optional)

Cash on delivery works out of the box. To also accept UPI / cards / netbanking:

1. Create a Razorpay account and copy your **Key ID** and **Key Secret** (start with Test Mode).
2. Put them in `.env` as `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
3. In the Razorpay dashboard → Webhooks, add `https://yourshop.com/api/payments/razorpay/webhook/` with events `payment.captured` and `order.paid`, choose a secret, and set it as `RAZORPAY_WEBHOOK_SECRET`. This confirms orders even if a customer closes the tab right after paying.
4. Restart: `docker compose up -d`.

How it stays safe: the server decides every price and total (the browser only sends product ids and quantities); payment signatures are verified on the server; unpaid online orders are cancelled after 30 minutes by the `scheduler` container and their stock returns to the shelf. If someone pays *after* that, the order is marked **Refund due** in the admin for you to refund in Razorpay.

> Test with Razorpay **Test Mode** and a few real-looking orders before switching to live keys.

## 4. Running the shop day to day

In `/admin/`:

- **Products:** edit price, stock, "available" and "featured" right in the list. Out-of-stock items still show, with no Add button.
- **Orders:** select orders and use the actions: *Confirm* → *Out for delivery* → *Delivered*, or *Cancel* (returns stock to the shelf). Cash-on-delivery orders become **Paid** when you mark them delivered. Online orders are confirmed automatically when paid.
- **Customers:** deactivate an account instead of deleting it (orders keep their history).
- Free-delivery limit, delivery fee and per-item limit are set in `.env` (`FREE_DELIVERY_THRESHOLD`, `DELIVERY_FEE`, `MAX_QTY_PER_ITEM`).

## 5. For developers

```bash
cd backend  && python manage.py test        # 50 tests: auth, catalogue, orders, stock, payments
cd frontend && npm run lint && npm test && npm run build
```

CI (`.github/workflows/ci.yml`) runs all of this on every push.

**API** (all under `/api/`): `config/`, `categories/`, `products/?search=&category=&ordering=&in_stock=&page=`, `auth/register|login|refresh|logout|me|change-password/`, `orders/`, `orders/<id>/`, `orders/<id>/cancel/`, `payments/checkout|verify/`, `payments/razorpay/webhook/`, `health/`.

**Design decisions worth knowing**

- Orders are created in one database transaction with the product rows locked, so two people can't buy the last item. Prices are copied onto the order, so later price changes don't alter past orders.
- The cart lives in the browser (guests can shop, and it survives reloads). It is refreshed against the server on the cart and checkout pages, and the server re-checks everything when the order is placed.
- Sign-in tokens are kept in `localStorage`. That is simple and survives reloads, but means an XSS bug would expose them. Keep dependencies updated and don't render untrusted HTML.
- Rate limits (login: 10/min, orders: 30/hour) use Django's in-memory cache, so they are per server process. For several servers, configure a shared cache such as Redis.

## 6. Known limits

- The wishlist is stored per browser, not per account.
- Product photos are stored on the server's disk (the `media` volume). If you move to a host without persistent disks, switch to object storage (S3/Cloudinary via `django-storages`).
- There is no password-reset-by-email flow, order-status emails (only confirmations), coupons, delivery-slot or PIN-code serviceability rules, or automated Razorpay refunds. These are good next features.
- Razorpay support follows Razorpay's documented flow and is covered by automated tests with a mocked gateway, but **has not been run against Razorpay's live or test servers**. Do that in Test Mode before launch.
