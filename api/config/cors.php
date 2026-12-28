<?php

/*
 * No cross-origin access is needed: the storefront calls the API on the same origin
 * (/api, /sanctum), so cookies and CSRF work without CORS. `paths` is empty on purpose.
 * Do not enable supports_credentials here without a real cross-origin requirement.
 */
return [

    'paths' => [],

    'allowed_methods' => ['*'],

    'allowed_origins' => [],

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false,

];
