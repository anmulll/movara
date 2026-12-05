#!/usr/bin/env bash
set -euo pipefail

php artisan config:cache

exec php artisan queue:work --tries=3 --timeout=90 --sleep=3 --max-time=3600
