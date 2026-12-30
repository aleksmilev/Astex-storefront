<?php

namespace Tests\Feature\Ops;

use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Tests\TestCase;

class SchedulerTest extends TestCase
{
    public function test_every_maintenance_task_is_scheduled(): void
    {
        $names = collect(app(Schedule::class)->events())->map(fn ($e) => $e->description)->all();

        foreach ([
            'catalog-cache-bump', 'baskets-prune', 'customer-reset-tokens-prune',
            'content-images-prune', 'failed-jobs-prune', 'failed-jobs-alert',
        ] as $name) {
            $this->assertContains($name, $names, "Missing scheduled task {$name}");
        }
    }

    public function test_failed_jobs_alert_is_silent_without_failures(): void
    {
        Mail::fake();
        DB::table('failed_jobs')->delete();

        $this->artisan('queue:failed-alert')->assertSuccessful();

        Mail::assertNothingSent();
    }

    public function test_failed_jobs_alert_mails_the_shop(): void
    {
        config(['shop.notify_email' => 'shop@example.test']);
        $sent = [];
        Mail::shouldReceive('raw')->once()->andReturnUsing(function ($text, $callback) use (&$sent) {
            $sent[] = $text;
        });
        DB::table('failed_jobs')->insert([
            'uuid' => (string) Str::uuid(), 'connection' => 'redis', 'queue' => 'default',
            'payload' => '{}', 'exception' => 'x', 'failed_at' => now(),
        ]);

        $this->artisan('queue:failed-alert')->assertSuccessful();

        $this->assertStringContainsString('1', $sent[0]);
    }

    public function test_failed_jobs_alert_fails_without_a_recipient(): void
    {
        config(['shop.notify_email' => null]);
        DB::table('failed_jobs')->insert([
            'uuid' => (string) Str::uuid(), 'connection' => 'redis', 'queue' => 'default',
            'payload' => '{}', 'exception' => 'x', 'failed_at' => now(),
        ]);

        $this->artisan('queue:failed-alert')->assertFailed();
    }
}
