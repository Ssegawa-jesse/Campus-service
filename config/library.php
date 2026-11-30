<?php

return [
    /*
     * Address that phones use to reach the system when a library card QR code
     * is scanned, e.g. http://192.168.1.20:8000 or https://library.mubs.ac.ug.
     * Leave empty to use the address the card page was opened with.
     */
    'qr_base_url' => env('QR_BASE_URL'),
];
