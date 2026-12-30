<?php

namespace App\Console\Commands;

use App\Services\Content\LegalDrafts;
use Illuminate\Console\Command;

class UpdateLegalDraftsCommand extends Command
{
    protected $signature = 'content:update-legal-drafts {--force : Overwrite pages an admin has edited too}';

    protected $description = 'Bring the terms, privacy and cookies pages up to the current drafts, skipping pages an admin edited';

    public function handle(LegalDrafts $drafts): int
    {
        $labels = [
            'updated' => 'updated',
            'current' => 'already current',
            'edited' => 'skipped: edited by an admin (use --force to overwrite)',
            'missing' => 'missing: run db:seed',
        ];

        foreach ($drafts->update((bool) $this->option('force')) as $key => $outcome) {
            $this->line(sprintf('%-8s %s', $key, $labels[$outcome]));
        }

        return self::SUCCESS;
    }
}
