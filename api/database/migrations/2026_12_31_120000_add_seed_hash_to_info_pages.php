<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('info_pages', function (Blueprint $table) {
            // md5 of title, lead and sections as last written by a seeder or `content:update-legal-drafts`. While the
            // stored page still hashes to this, nobody has edited it and a newer draft may replace it.
            $table->string('seed_hash', 32)->nullable()->after('needs_legal_review');
        });
    }

    public function down(): void
    {
        Schema::table('info_pages', function (Blueprint $table) {
            $table->dropColumn('seed_hash');
        });
    }
};
