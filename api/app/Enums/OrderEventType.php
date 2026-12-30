<?php

namespace App\Enums;

/** What a history line of an order records. */
enum OrderEventType: string
{
    case Status = 'status';
    case Note = 'note';
    case Shipment = 'shipment';
    case Payment = 'payment';
}
