<?php

namespace Tests\Unit;

use App\Support\SofiaDate;
use Carbon\CarbonImmutable;
use Tests\TestCase;

class SofiaDateTest extends TestCase
{
    public function test_to_date_converts_a_utc_instant_to_the_sofia_calendar_date(): void
    {
        // DST day: Sofia is UTC+2 until 03:00 local, then UTC+3.
        $this->assertSame('2026-03-29', SofiaDate::toDate('2026-03-29T00:30:00Z'));
        // Late evening UTC is already the next day in Sofia.
        $this->assertSame('2027-01-01', SofiaDate::toDate('2026-12-31T22:30:00Z'));
        $this->assertSame('2026-12-31', SofiaDate::toDate('2026-12-31T21:59:59Z'));
        $this->assertSame('2026-07-02', SofiaDate::toDate(CarbonImmutable::parse('2026-07-01T21:00:00Z')));
    }

    public function test_today_follows_the_sofia_date(): void
    {
        CarbonImmutable::setTestNow('2026-12-31T22:30:00Z');

        $this->assertSame('2027-01-01', SofiaDate::today());

        CarbonImmutable::setTestNow();
    }

    public function test_format_gives_day_month_short_year_and_time(): void
    {
        $this->assertSame('28.12.26, 17:05', SofiaDate::format('2026-12-28T15:05:00Z'));
        $this->assertSame('15.07.26, 03:00', SofiaDate::format(CarbonImmutable::parse('2026-07-15T00:00:00Z')));
        $this->assertSame('', SofiaDate::format(null));
    }

    public function test_format_date_gives_day_month_full_year(): void
    {
        $this->assertSame('05.03.2026', SofiaDate::formatDate('2026-03-05'));
        $this->assertSame('01.01.2027', SofiaDate::formatDate('2026-12-31T22:30:00Z'));
        $this->assertSame('', SofiaDate::formatDate(null));
    }

    public function test_day_bounds_convert_a_sofia_date_to_utc(): void
    {
        // Winter: UTC+2.
        $this->assertSame('2026-12-27 22:00:00', SofiaDate::startOfDayUtc('2026-12-28')->format('Y-m-d H:i:s'));
        $this->assertSame('2026-12-28 21:59:59', SofiaDate::endOfDayUtc('2026-12-28')->format('Y-m-d H:i:s'));
        // Summer: UTC+3.
        $this->assertSame('2026-06-30 21:00:00', SofiaDate::startOfDayUtc('2026-07-01')->format('Y-m-d H:i:s'));
        // DST day is 23 hours long: 2026-03-28 22:00Z .. 2026-03-29 20:59:59Z.
        $this->assertSame('2026-03-28 22:00:00', SofiaDate::startOfDayUtc('2026-03-29')->format('Y-m-d H:i:s'));
        $this->assertSame('2026-03-29 20:59:59', SofiaDate::endOfDayUtc('2026-03-29')->format('Y-m-d H:i:s'));
        $this->assertSame('UTC', SofiaDate::startOfDayUtc('2026-03-29')->getTimezone()->getName());
    }
}
