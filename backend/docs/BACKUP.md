# Backup Strategy — SoloPay

This describes a minimal backup strategy for production.

## Recommended approach
Use `spatie/laravel-backup` to create application and database backups and store them offsite (S3, GCS).

### Install

```bash
composer require spatie/laravel-backup
php artisan vendor:publish --provider="Spatie\Backup\BackupServiceProvider"
```

### Configure
Edit `config/backup.php` to add your S3 disk and retention policy.
Set env vars in `.env` (example):

```
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_DEFAULT_REGION=...
AWS_BUCKET=...
```

### Run manually

```bash
php artisan backup:run
```

### Schedule daily backups
Edit `app/Console/Kernel.php` and add:

```php
$schedule->command('backup:run')->dailyAt('02:00');
```

Ensure cron runs Laravel scheduler:

```bash
* * * * * cd /path/to/app && php artisan schedule:run >> /dev/null 2>&1
```

## Quick alternative
If you cannot use spatie package immediately, add a simple DB dump cron:

```bash
0 3 * * * /usr/bin/mysqldump -u DB_USER -p"DB_PASS" DB_NAME | gzip > /backups/db-$(date +\%F).sql.gz
```

Then sync `/backups` to S3 with `aws s3 sync /backups s3://your-bucket --delete`.

## Restore testing
Regularly test restores in a staging environment to ensure backups are valid.

