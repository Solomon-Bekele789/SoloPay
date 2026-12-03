# AWS Deployment Guide — SoloPay (Portfolio Demo & SaaS Ready)

This guide covers deploying SoloPay on an **AWS EC2 (Ubuntu 24.04 LTS)** or **AWS Lightsail** instance so companies and portfolio visitors can access your live website, test free sign-up, and explore the interactive multi-role demo.

---

## 1. Server Requirements

- Ubuntu 22.04 / 24.04 LTS (t3.small / 2 GB RAM recommended for Composer + Node build)
- Nginx, PHP 8.3 (`php8.3-fpm`, `php8.3-mysql`, `php8.3-mbstring`, `php8.3-xml`, `php8.3-curl`, `php8.3-bcmath`, `php8.3-zip`), Composer
- MySQL 8.x (local or AWS RDS)
- Node.js 20+ & npm (for building `frontend/dist`)
- Supervisor (for `php artisan queue:work`)
- Certbot (for free Let's Encrypt HTTPS)

---

## 2. Backend Setup (`/var/www/solopay/backend`)

```bash
cd /var/www/solopay/backend
composer install --no-dev --optimize-autoloader
cp env.production.example .env
php artisan key:generate
```

Configure `backend/.env` for **Portfolio Demo Mode**:

```env
APP_NAME=SoloPay
APP_ENV=production
APP_DEBUG=false
APP_URL=https://solopay.yourdomain.com
FRONTEND_URL=https://solopay.yourdomain.com

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=solopay
DB_USERNAME=solopay_user
DB_PASSWORD=<STRONG_PASSWORD>

QUEUE_CONNECTION=database
CACHE_STORE=database
SESSION_DRIVER=database

# Safe sandbox drivers for public portfolio visitors
BANK_DRIVER=simulated
SMS_DRIVER=log
MAIL_MAILER=log
```

Run migrations, seed demo data, and cache Laravel config/routes:

```bash
php artisan migrate --force
php artisan db:seed --force
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

Set permissions for `storage` and `bootstrap/cache`:

```bash
sudo chown -R www-data:www-data /var/www/solopay/backend/storage /var/www/solopay/backend/bootstrap/cache
```

---

## 3. Frontend Build (`/var/www/solopay/frontend`)

Create `frontend/.env.production` before building:

```env
VITE_API_URL=https://solopay.yourdomain.com/api
VITE_ENABLE_DEMO=true
```

Build the static SPA bundle:

```bash
cd /var/www/solopay/frontend
npm ci
npm run build
```

This outputs static assets into `/var/www/solopay/frontend/dist`.

---

## 4. Nginx Configuration (Single-Domain SPA + `/api` Reverse Proxy)

Create `/etc/nginx/sites-available/solopay`:

```nginx
server {
    listen 80;
    server_name solopay.yourdomain.com;

    # Serve React SPA
    root /var/www/solopay/frontend/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # Forward API calls to Laravel
    location ^~ /api {
        try_files $uri /api_index.php?$query_string;
    }

    location = /api_index.php {
        internal;
        include fastcgi_params;
        fastcgi_param SCRIPT_FILENAME /var/www/solopay/backend/public/index.php;
        fastcgi_pass unix:/run/php/php8.3-fpm.sock;
    }

    location ~ /\. {
        deny all;
    }
}
```

Enable the site and issue HTTPS with Certbot:

```bash
sudo ln -s /etc/nginx/sites-available/solopay /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d solopay.yourdomain.com
```

> **Note:** Make sure AWS EC2 Security Group allows inbound TCP ports `80` (HTTP), `443` (HTTPS), and `22` (SSH from your IP).

---

## 5. Queue Worker (Supervisor)

Follow [DEPLOYMENT.md](DEPLOYMENT.md) to configure Supervisor running `php /var/www/solopay/backend/artisan queue:work`.

---

## 6. Nightly Demo Reset (Recommended for Portfolio Mode)

If public visitors test adding/deleting employees or submitting batches, schedule a daily reset at 03:00 UTC so the sandbox always stays clean (`crontab -e`):

```cron
0 3 * * * cd /var/www/solopay/backend && php artisan migrate:fresh --seed --force >> /var/log/solopay-demo-reset.log 2>&1
```

---

## 7. Transitioning From Portfolio Demo → Commercial SaaS

When you are ready to launch SoloPay commercially for real customers:

1. Disable demo buttons in `frontend/.env.production` and rebuild:
   ```env
   VITE_ENABLE_DEMO=false
   ```
   ```bash
   cd /var/www/solopay/frontend && npm run build
   ```
2. Remove the nightly `migrate:fresh --seed` cron job and enable automated backups ([BACKUP.md](BACKUP.md)).
3. Change all seeded default passwords or remove `TestDataSeeder` in production.
4. Configure real production credentials in `backend/.env` for:
   - `MAIL_MAILER=smtp` (or SES / Mailgun / Postmark)
   - `SMS_DRIVER=afromessage` or `africastalking`
   - `BANK_DRIVER=cbe` or `awash` (once bank API credentials are issued)
