<?php

return [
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
