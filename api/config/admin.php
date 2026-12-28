<?php

return [
    /*
    | Where the Filament panel lives. Prod: ADMIN_DOMAIN=admin.example.bg and ADMIN_PATH= (empty), so the
    | panel is at https://admin.example.bg/. Dev: no domain, path "admin" -> http://localhost:8000/admin.
    */
    'domain' => env('ADMIN_DOMAIN') ?: null,
    'path' => env('ADMIN_PATH', 'admin'),

    /*
    | Session limits for admins. SESSION_LIFETIME (minutes, .env) must be >= idle_minutes, or Laravel drops
    | the session first. Customer sessions (segment 13) do not use these; they rely on remember-me.
    */
    'idle_minutes' => (int) env('ADMIN_IDLE_MINUTES', 120),
    'absolute_minutes' => (int) env('ADMIN_ABSOLUTE_MINUTES', 720),

    /*
    | Initial admin created by AdminSeeder. In local/testing the seeder falls back to
    | admin@test.com / test-admin-123456 when these are empty. In any other environment
    | all three values are required.
    */
    'seed' => [
        'email' => env('ADMIN_SEED_EMAIL'),
        'name' => env('ADMIN_SEED_NAME'),
        'password' => env('ADMIN_SEED_PASSWORD'),
    ],
];
