# Deployment Checklist — SoloPay

This document lists production deployment steps and recommended runtime processes.

## Supervisor (queue worker)
Use Supervisor (or another process manager) to keep Laravel queue workers running.

Sample Supervisor unit (Linux) — `/etc/supervisor/conf.d/solopay-queue.conf`:

[program:solopay-queue]
command=php /path/to/your/app/artisan queue:work --sleep=3 --tries=3 --timeout=90
process_name=%(program_name)s_%(process_num)02d
numprocs=1
autostart=true
autorestart=true
user=www-data
redirect_stderr=true
stdout_logfile=/var/log/solopay/queue.log

After creating the file:

```bash
sudo supervisorctl reread
sudo supervisorctl update
sudo supervisorctl start solopay-queue:*
```

Adjust `user`, `numprocs`, and `command` paths to match your environment.

## Systemd alternative
If you prefer `systemd`, create a service that runs `php artisan queue:work` with a restart policy.

## Environment
- Ensure `.env` contains `QUEUE_CONNECTION=database` and the database is migrated with the jobs table (`php artisan queue:table` + migrate if using database queues).
- Ensure `QUEUE_WORKER_SUPERVISOR=true` (optional flag for your deployment tooling).

## Logs & Monitoring
- Route queue logs to a central log aggregator (Papertrail, ELK, Datadog).
- Add alerting on failing jobs and queue backlog.

## Misc
- Run `php artisan horizon` only if you use Laravel Horizon (recommended for heavy queue usage).

