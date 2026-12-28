# Astex API

Laravel 13 API and Filament admin for the Astex storefront. Run everything inside Docker (`make up`, `make test`, `make sh-api`); never install PHP on the host.

## Admin (Filament) conventions

Every admin screen in segments 04, 06, 12, 14 and 15 follows these rules.

- **Navigation.** Group and sort come from `App\Filament\Support\Nav` (demo tab order). A placeholder page in `app/Filament/Pages/Placeholders` is replaced by the real resource and then deleted.
- **Language.** Labels, messages and notifications are Bulgarian, copied from the demo where it has the text. Dates are shown in Europe/Sofia (`dd.mm.yy, HH:mm`); storage is UTC.
- **Business rules live in services** (`app/Services/...`), not in Filament classes, so the API, admin and tests share them. See `App\Services\Admins\AdminManager` for the pattern.
- **Audit every write** with `App\Services\Audit\AuditLogger::log($action, $entityType, $entityId, $summary, $changes)`. Vocabulary: actions `login logout password create update archive restore duplicate reorder status`; entity types `admin admin_user product category category_group pack home content info_page order inquiry`. Summaries are Bulgarian in the demo's wording ("Нов продукт: ...", "Поръчка #AX-...: Нова → Потвърдена"). Build `changes` with `AuditsChanges::diff($model)` and write an entry only when something changed. The logger never throws into the caller.
- **Optimistic locking** on products, orders and inquiries: put `OptimisticLock::field()` in the form, `use OptimisticLock;` in the Edit page, and call `$this->assertFresh($record, $token)` in custom actions. Those tables need `timestampsTz(6)` and the model `HasMicrosecondTimestamps` (Eloquent writes whole seconds otherwise). Outside Filament use `OptimisticLockGuard`.
- **Navigation badges** ("N нови"): register a counter with `NavBadge::register('orders.placed', fn () => ...)` in a service provider, `use HasNavBadge;` with `$navBadgeKey` on the resource, and call `NavBadge::forget($key)` when the counted state changes. Counts are cached 30 s; 0 shows nothing. Keys: `orders.placed` (segment 14), `requests.new` (segment 12).
- **Bump cache versions** (`cache:catalog:v`, `cache:content:v`) on every catalog or content write (segments 04 and 06).
- **No hard deletes** for catalog entities (archive instead). Admin accounts are deactivated, never deleted. Audit entries are immutable.
- **Session limits.** `EnsureAdminSessionFresh` (idle 2 h, absolute 12 h, password change, inactive) runs on every panel request and is available as `admin.fresh` for `/api/editor/*`. Limits are in `config/admin.php`; `SESSION_LIFETIME` must stay at least as long as the idle limit.
- **Passwords.** Admins: 12 to 200 characters and not the email (`App\Rules\AdminPassword`). There is no admin password reset by email: use `php artisan astex:admin-password {email}`.

## Shared admin session (visual editor, segment 15)

The storefront asks `GET /api/editor/session` (a stub until segment 15) whether an admin is signed in. That works only if the `astex_session` cookie set by the admin panel is also sent to the storefront's `/api` requests.

| Environment | Setting | Result |
|---|---|---|
| Dev | `SESSION_DOMAIN` empty | Cookies are per host, not per port, so a login at `localhost:8000/admin` is also sent to `localhost:4200/api/...`. |
| Prod | `SESSION_DOMAIN=.example.bg`, `SESSION_SECURE_COOKIE=true`, `ADMIN_DOMAIN=admin.example.bg` | The cookie from `admin.example.bg` reaches `example.bg/api/...`. |
| Prodlike | `SESSION_DOMAIN=.astex.localhost`, `SESSION_SECURE_COOKIE=true` | Same as prod on `astex.localhost:8443`. Browsers may refuse a cookie domain on `.localhost`; if so the editor cannot be tried on prodlike, only in dev. Not verified yet. |

Also list the storefront and admin hosts in `SANCTUM_STATEFUL_DOMAINS`. The route group for editor endpoints uses the `web` middleware plus `admin.fresh`.

---

<p align="center"><a href="https://laravel.com" target="_blank"><img src="https://raw.githubusercontent.com/laravel/art/master/logo-lockup/5%20SVG/2%20CMYK/1%20Full%20Color/laravel-logolockup-cmyk-red.svg" width="400" alt="Laravel Logo"></a></p>

<p align="center">
<a href="https://github.com/laravel/framework/actions"><img src="https://github.com/laravel/framework/workflows/tests/badge.svg" alt="Build Status"></a>
<a href="https://packagist.org/packages/laravel/framework"><img src="https://img.shields.io/packagist/dt/laravel/framework" alt="Total Downloads"></a>
<a href="https://packagist.org/packages/laravel/framework"><img src="https://img.shields.io/packagist/v/laravel/framework" alt="Latest Stable Version"></a>
<a href="https://packagist.org/packages/laravel/framework"><img src="https://img.shields.io/packagist/l/laravel/framework" alt="License"></a>
</p>

## About Laravel

Laravel is a web application framework with expressive, elegant syntax. We believe development must be an enjoyable and creative experience to be truly fulfilling. Laravel takes the pain out of development by easing common tasks used in many web projects, such as:

- [Simple, fast routing engine](https://laravel.com/docs/routing).
- [Powerful dependency injection container](https://laravel.com/docs/container).
- Multiple back-ends for [session](https://laravel.com/docs/session) and [cache](https://laravel.com/docs/cache) storage.
- Expressive, intuitive [database ORM](https://laravel.com/docs/eloquent).
- Database agnostic [schema migrations](https://laravel.com/docs/migrations).
- [Robust background job processing](https://laravel.com/docs/queues).
- [Real-time event broadcasting](https://laravel.com/docs/broadcasting).

Laravel is accessible, powerful, and provides tools required for large, robust applications.

## Learning Laravel

Laravel has the most extensive and thorough [documentation](https://laravel.com/docs) and video tutorial library of all modern web application frameworks, making it a breeze to get started with the framework.

In addition, [Laracasts](https://laracasts.com) contains thousands of video tutorials on a range of topics including Laravel, modern PHP, unit testing, and JavaScript. Boost your skills by digging into our comprehensive video library.

You can also watch bite-sized lessons with real-world projects on [Laravel Learn](https://laravel.com/learn), where you will be guided through building a Laravel application from scratch while learning PHP fundamentals.

## Agentic Development

Laravel's predictable structure and conventions make it ideal for AI coding agents like Claude Code, Cursor, and GitHub Copilot. Install [Laravel Boost](https://laravel.com/docs/ai) to supercharge your AI workflow:

```bash
composer require laravel/boost --dev

php artisan boost:install
```

Boost provides your agent 15+ tools and skills that help agents build Laravel applications while following best practices.

## Contributing

Thank you for considering contributing to the Laravel framework! The contribution guide can be found in the [Laravel documentation](https://laravel.com/docs/contributions).

## Code of Conduct

In order to ensure that the Laravel community is welcoming to all, please review and abide by the [Code of Conduct](https://laravel.com/docs/contributions#code-of-conduct).

## Security Vulnerabilities

If you discover a security vulnerability within Laravel, please send an e-mail to Taylor Otwell via [taylor@laravel.com](mailto:taylor@laravel.com). All security vulnerabilities will be promptly addressed.

## License

The Laravel framework is open-sourced software licensed under the [MIT license](https://opensource.org/licenses/MIT).
