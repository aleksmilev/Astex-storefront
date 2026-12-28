# syntax=docker/dockerfile:1
FROM php:8.4-fpm-bookworm AS base
COPY --from=mlocati/php-extension-installer /usr/bin/install-php-extensions /usr/local/bin/
RUN install-php-extensions pdo_pgsql pgsql intl bcmath gd zip redis opcache pcntl exif \
 && apt-get update \
 && apt-get install -y --no-install-recommends libfcgi-bin \
 && rm -rf /var/lib/apt/lists/*
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
WORKDIR /var/www/html
COPY docker/php/fpm-pool.conf /usr/local/etc/php-fpm.d/zz-astex.conf

# ---- dev: code is bind-mounted, no code copied ----
FROM base AS dev
RUN install-php-extensions xdebug
COPY docker/php/php-dev.ini /usr/local/etc/php/conf.d/99-astex.ini

# ---- prod ----
FROM base AS prod
COPY docker/php/php.ini /usr/local/etc/php/conf.d/99-astex.ini
COPY api/composer.json api/composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction
COPY api/ .
RUN composer dump-autoload --optimize --no-dev \
 && php artisan package:discover --ansi \
 && if php artisan list --raw | grep -q '^filament:assets'; then php artisan filament:assets; fi \
 && mkdir -p storage/app/public storage/framework/cache storage/framework/sessions storage/framework/views storage/logs \
 && chown -R www-data:www-data storage bootstrap/cache
COPY docker/php/entrypoint.sh /usr/local/bin/astex-entrypoint
RUN chmod +x /usr/local/bin/astex-entrypoint
ENTRYPOINT ["astex-entrypoint"]
CMD ["php-fpm"]
