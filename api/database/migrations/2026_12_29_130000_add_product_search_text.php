<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/*
 * Segment 05: `products.search_text`, the normalized haystack for token substring search (name, SKU, brand,
 * category, spec lines, attribute values; not the description). It extends the segment 03 trigger functions
 * instead of adding parallel triggers. The brand/category refresh runs a raw UPDATE, which does not touch
 * updated_at (the optimistic-lock token).
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared('ALTER TABLE products ADD COLUMN search_text text');

        DB::unprepared(<<<'SQL'
CREATE OR REPLACE FUNCTION astex_product_search_text(p products) RETURNS text
LANGUAGE sql STABLE
AS $$
SELECT lower(astex_unaccent(concat_ws(' ',
  p.name,
  p.sku,
  replace(p.sku, '-', ' '),
  (SELECT b.name FROM brands b WHERE b.id = p.brand_id),
  (SELECT c.name FROM categories c WHERE c.id = p.category_id),
  (SELECT string_agg(l, ' ') FROM jsonb_array_elements_text(p.spec_lines) AS l),
  (
    SELECT string_agg(
      CASE WHEN jsonb_typeof(e.value) = 'object'
        THEN coalesce(e.value->>'display', '') || ' ' || coalesce(e.value->>'value', '')
        ELSE e.value #>> '{}'
      END, ' ')
    FROM jsonb_each(CASE WHEN jsonb_typeof(p.attribute_values) = 'object' THEN p.attribute_values ELSE '{}'::jsonb END) AS e
  )
)))
$$
SQL);

        DB::unprepared(<<<'SQL'
CREATE OR REPLACE FUNCTION astex_products_search_vector_set() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.search_vector := astex_product_search_vector(NEW);
  NEW.search_text := astex_product_search_text(NEW);
  RETURN NEW;
END
$$
SQL);

        DB::unprepared(<<<'SQL'
CREATE OR REPLACE FUNCTION astex_brand_search_refresh() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE products SET search_vector = astex_product_search_vector(products.*), search_text = astex_product_search_text(products.*)
  WHERE brand_id = NEW.id;
  RETURN NULL;
END
$$
SQL);
        DB::unprepared(<<<'SQL'
CREATE OR REPLACE FUNCTION astex_category_search_refresh() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE products SET search_vector = astex_product_search_vector(products.*), search_text = astex_product_search_text(products.*)
  WHERE category_id = NEW.id;
  RETURN NULL;
END
$$
SQL);

        DB::unprepared('CREATE INDEX products_search_text_trgm ON products USING gin (search_text gin_trgm_ops)');
        DB::unprepared('UPDATE products SET search_text = astex_product_search_text(products.*)');
    }

    public function down(): void
    {
        DB::unprepared('DROP INDEX IF EXISTS products_search_text_trgm');

        // Back to the segment 03 versions of the functions.
        DB::unprepared(<<<'SQL'
CREATE OR REPLACE FUNCTION astex_products_search_vector_set() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.search_vector := astex_product_search_vector(NEW);
  RETURN NEW;
END
$$
SQL);
        DB::unprepared(<<<'SQL'
CREATE OR REPLACE FUNCTION astex_brand_search_refresh() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE products SET search_vector = astex_product_search_vector(products.*) WHERE brand_id = NEW.id;
  RETURN NULL;
END
$$
SQL);
        DB::unprepared(<<<'SQL'
CREATE OR REPLACE FUNCTION astex_category_search_refresh() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE products SET search_vector = astex_product_search_vector(products.*) WHERE category_id = NEW.id;
  RETURN NULL;
END
$$
SQL);

        DB::unprepared('DROP FUNCTION IF EXISTS astex_product_search_text(products)');
        DB::unprepared('ALTER TABLE products DROP COLUMN IF EXISTS search_text');
    }
};
