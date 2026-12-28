<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/*
 * Full-text and trigram search for products (consumed by segment 05).
 * pg_trgm and unaccent are trusted extensions, so the database owner may create them.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared('CREATE EXTENSION IF NOT EXISTS pg_trgm');
        DB::unprepared('CREATE EXTENSION IF NOT EXISTS unaccent');

        // OR REPLACE everywhere: migrate:fresh drops tables but leaves plain functions behind.
        // unaccent() is only STABLE; pinning the dictionary makes a wrapper that indexes accept.
        DB::unprepared(<<<'SQL'
CREATE OR REPLACE FUNCTION astex_unaccent(text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, $1) $$
SQL);

        DB::unprepared('ALTER TABLE products ADD COLUMN search_vector tsvector');

        // Weights: A name + SKU (also with dashes as spaces, so "AX 1001" matches), B brand,
        // C category + spec lines + attribute values/displays, D description.
        DB::unprepared(<<<'SQL'
CREATE OR REPLACE FUNCTION astex_product_search_vector(p products) RETURNS tsvector
LANGUAGE sql STABLE
AS $$
SELECT
  setweight(to_tsvector('simple', astex_unaccent(lower(p.name || ' ' || p.sku || ' ' || replace(p.sku, '-', ' ')))), 'A') ||
  setweight(to_tsvector('simple', astex_unaccent(lower(
    coalesce((SELECT b.name FROM brands b WHERE b.id = p.brand_id), '')
  ))), 'B') ||
  setweight(to_tsvector('simple', astex_unaccent(lower(
    coalesce((SELECT c.name FROM categories c WHERE c.id = p.category_id), '') || ' ' ||
    coalesce((SELECT string_agg(l, ' ') FROM jsonb_array_elements_text(p.spec_lines) AS l), '') || ' ' ||
    coalesce((
      SELECT string_agg(
        CASE WHEN jsonb_typeof(e.value) = 'object'
          THEN coalesce(e.value->>'display', '') || ' ' || coalesce(e.value->>'value', '')
          ELSE e.value #>> '{}'
        END, ' ')
      FROM jsonb_each(CASE WHEN jsonb_typeof(p.attribute_values) = 'object' THEN p.attribute_values ELSE '{}'::jsonb END) AS e
    ), '')
  ))), 'C') ||
  setweight(to_tsvector('simple', astex_unaccent(lower(coalesce(p.description, '')))), 'D')
$$
SQL);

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
CREATE TRIGGER products_search_vector_trg
BEFORE INSERT OR UPDATE OF name, sku, brand_id, category_id, spec_lines, attribute_values, description
ON products
FOR EACH ROW EXECUTE FUNCTION astex_products_search_vector_set()
SQL);

        // Renaming a brand or category refreshes its products. The raw UPDATE leaves updated_at alone,
        // so optimistic-lock tokens survive (and it does not re-fire the BEFORE trigger above).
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
        DB::unprepared('CREATE TRIGGER brands_search_refresh_trg AFTER UPDATE OF name ON brands FOR EACH ROW EXECUTE FUNCTION astex_brand_search_refresh()');
        DB::unprepared('CREATE TRIGGER categories_search_refresh_trg AFTER UPDATE OF name ON categories FOR EACH ROW EXECUTE FUNCTION astex_category_search_refresh()');

        DB::unprepared('CREATE INDEX products_search_vector_idx ON products USING gin (search_vector)');
        DB::unprepared('CREATE INDEX products_name_sku_trgm ON products USING gin (astex_unaccent(lower(name || \' \' || sku)) gin_trgm_ops)');

        DB::unprepared('UPDATE products SET search_vector = astex_product_search_vector(products.*)');
    }

    public function down(): void
    {
        DB::unprepared('DROP INDEX IF EXISTS products_name_sku_trgm');
        DB::unprepared('DROP INDEX IF EXISTS products_search_vector_idx');
        DB::unprepared('DROP TRIGGER IF EXISTS categories_search_refresh_trg ON categories');
        DB::unprepared('DROP TRIGGER IF EXISTS brands_search_refresh_trg ON brands');
        DB::unprepared('DROP TRIGGER IF EXISTS products_search_vector_trg ON products');
        DB::unprepared('DROP FUNCTION IF EXISTS astex_category_search_refresh()');
        DB::unprepared('DROP FUNCTION IF EXISTS astex_brand_search_refresh()');
        DB::unprepared('DROP FUNCTION IF EXISTS astex_products_search_vector_set()');
        DB::unprepared('DROP FUNCTION IF EXISTS astex_product_search_vector(products)');
        DB::unprepared('ALTER TABLE products DROP COLUMN IF EXISTS search_vector');
        DB::unprepared('DROP FUNCTION IF EXISTS astex_unaccent(text)');
        // The extensions stay: other objects or databases may use them.
    }
};
