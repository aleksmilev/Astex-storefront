# syntax=docker/dockerfile:1
ARG API_IMAGE
ARG WEB_IMAGE
FROM ${API_IMAGE} AS api
FROM ${WEB_IMAGE} AS web

FROM nginx:stable-alpine
RUN rm /etc/nginx/conf.d/default.conf
# envsubst renders this into /etc/nginx/conf.d/astex.conf at start (only defined env vars are replaced)
COPY docker/nginx/astex.conf.template /etc/nginx/templates/astex.conf.template
COPY --from=api /var/www/html/public /var/www/api-public
COPY --from=web /app/browser /var/www/web
ENV DOMAIN=example.bg
