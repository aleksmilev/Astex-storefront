# syntax=docker/dockerfile:1
FROM php:8.4-fpm-alpine AS base
COPY --from=mlocati/php-extension-installer /usr/bin/install-php-extensions /usr/local/bin/
# fcgi: cgi-fcgi for the PHP-FPM healthcheck; icu-data-full: Alpine ships only English ICU data by default (bg-BG needed)
RUN install-php-extensions pdo_pgsql pgsql intl bcmath gd zip redis opcache pcntl exif \
 && apk add --no-cache fcgi icu-data-full \
 && rm /usr/local/bin/install-php-extensions
WORKDIR /var/www/html
COPY docker/php/fpm-pool.conf /usr/local/etc/php-fpm.d/zz-astex.conf

# ---- dev: code is bind-mounted, no code copied ----
FROM base AS dev
COPY --from=mlocati/php-extension-installer /usr/bin/install-php-extensions /usr/local/bin/
RUN install-php-extensions xdebug
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
COPY docker/php/php-dev.ini /usr/local/etc/php/conf.d/99-astex.ini

# ---- vendor: composer runs here, so composer itself stays out of the prod image ----
FROM base AS vendor
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
COPY api/composer.json api/composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction \
 && rm -rf /root/.composer/cache
COPY api/ .
RUN composer dump-autoload --optimize --no-dev \
 && php artisan package:discover --ansi \
 && if php artisan list --raw | grep -q '^filament:assets'; then php artisan filament:assets; fi \
 && rm -rf tests node_modules storage/logs/* \
 && mkdir -p storage/app/public storage/framework/cache storage/framework/sessions storage/framework/views storage/logs

# ---- prod ----
FROM base AS prod
COPY docker/php/php.ini /usr/local/etc/php/conf.d/99-astex.ini
COPY --from=vendor /var/www/html /var/www/html
RUN chown -R www-data:www-data storage bootstrap/cache
COPY docker/php/entrypoint.sh /usr/local/bin/astex-entrypoint
RUN chmod +x /usr/local/bin/astex-entrypoint
ENTRYPOINT ["astex-entrypoint"]
CMD ["php-fpm"]
