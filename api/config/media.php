<?php

/*
 * Image pipeline settings (segment 03.5). Sizes are the longest side in pixels; variants are never upscaled.
 */
return [

    'disk' => 'public',

    'variants' => [
        'thumb' => 160,
        'card' => 480,
        'full' => 1200,
    ],

    'webp_quality' => 80,

    // 15 MB, matching the demo and the Livewire upload rule.
    'max_bytes' => 15 * 1024 * 1024,

    // Sniffed MIME type => stored extension.
    'allowed' => [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/avif' => 'avif',
    ],

];
