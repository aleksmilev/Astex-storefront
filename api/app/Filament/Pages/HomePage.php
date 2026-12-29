<?php

namespace App\Filament\Pages;

use App\Filament\Support\Nav;
use App\Models\Admin;
use App\Models\Product;
use App\Services\Content\HomeLayoutService;
use Filament\Actions\Action;
use Filament\Forms\Components\Hidden;
use Filament\Forms\Components\Repeater;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Toggle;
use Filament\Notifications\Notification;
use Filament\Pages\Concerns\HasUnsavedDataChangesAlert;
use Filament\Pages\Page;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\Flex;
use Filament\Schemas\Components\Html;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Filament\Support\Components\Attributes\Exposed;
use Filament\Support\Components\Attributes\Unexposed;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * "Начална страница" of the demo admin (demo/admin/js/manage.js renderHome): order and visibility of the 7 home
 * sections and the two product lists. Nothing reaches the storefront until "Запази подредбата".
 *
 * @property-read Schema $form
 */
class HomePage extends Page
{
    use HasUnsavedDataChangesAlert;

    /** @var array<string, mixed>|null */
    public ?array $data = [];

    protected static ?string $navigationLabel = 'Начална страница';

    protected static ?string $title = 'Начална страница';

    protected static string|\UnitEnum|null $navigationGroup = Nav::GROUP_SHOP;

    protected static ?int $navigationSort = Nav::HOME;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-home';

    protected string $view = 'filament.pages.home-page';

    /** @var array<int, array{name: string, sku: string, archived: bool, thumb: ?string}>|null */
    protected ?array $productInfo = null;

    #[Unexposed]
    public function mount(): void
    {
        $this->loadLayout();
    }

    public function getSubheading(): ?string
    {
        return 'Нищо не се променя във витрината, докато не натиснете „Запази подредбата“. Най-много 12 продукта във всеки списък.';
    }

    #[Unexposed]
    public function defaultForm(Schema $schema): Schema
    {
        return $schema->statePath('data');
    }

    #[Unexposed]
    public function form(Schema $schema): Schema
    {
        return $schema->components([
            Section::make('Секции на началната страница')
                ->description('Подредете секциите с влачене и изберете коя да е видима.')
                ->schema([
                    Repeater::make('sections')
                        ->hiddenLabel()
                        ->addable(false)
                        ->deletable(false)
                        ->reorderable()
                        ->reorderableWithButtons()
                        ->itemLabel(fn (array $state): string => config('content.home_sections')[$state['key'] ?? ''] ?? '')
                        ->schema([
                            Hidden::make('key'),
                            Toggle::make('visible')->label('Видима'),
                        ]),
                ]),
            $this->listSection('featured', 'Топ продукти за офиса'),
            $this->listSection('popular', 'Промоции'),
        ]);
    }

    private function listSection(string $list, string $title): Section
    {
        $add = 'add_'.$list;

        return Section::make($title)->schema([
            Html::make(fn (): string => $this->listIsEmpty($list)
                ? '<p class="astex-muted">Списъкът е празен — секцията ще бъде без продукти.</p>'
                : ''),
            Repeater::make($list)
                ->hiddenLabel()
                ->addable(false)
                ->reorderable()
                ->reorderableWithButtons()
                ->deleteAction(fn (Action $action) => $action->label('Премахни'))
                ->schema([
                    Hidden::make('product_id'),
                    Html::make(fn (Get $get): string => $this->productRow((int) $get('product_id'))),
                ]),
            Flex::make([
                Select::make($add)
                    ->label('Изберете продукт')
                    ->placeholder('Изберете продукт')
                    ->searchable()
                    ->getSearchResultsUsing(fn (string $search): array => $this->searchProducts($search))
                    ->getOptionLabelUsing(fn ($value): ?string => $this->optionLabel((int) $value)),
                Actions::make([
                    Action::make('add_'.$list.'_button')
                        ->label('Добави')
                        ->color('gray')
                        ->action(fn () => $this->addProduct($list)),
                ])->alignEnd()->grow(false),
            ])->verticallyAlignEnd(),
        ]);
    }

    /** @return list<Action> */
    protected function getHeaderActions(): array
    {
        return [
            Action::make('cancel')->label('Отказ')->color('gray')->action(fn () => $this->loadLayout()),
            Action::make('save')->label('Запази подредбата')->action(fn () => $this->save()),
        ];
    }

    /** Fills the form from the stored layout (also "Отказ"). */
    #[Unexposed]
    public function loadLayout(): void
    {
        $layout = app(HomeLayoutService::class)->layout();

        $this->form->fill([
            'sections' => array_map(fn (array $s) => ['key' => $s['key'], 'visible' => $s['visible']], $layout['sections']),
            'featured' => array_map(fn (int $id) => ['product_id' => $id], $layout['featured']),
            'popular' => array_map(fn (int $id) => ['product_id' => $id], $layout['popular']),
            'add_featured' => null,
            'add_popular' => null,
        ]);

        $this->rememberData();
    }

    #[Exposed]
    public function addProduct(string $list): void
    {
        abort_unless(in_array($list, HomeLayoutService::LISTS, true), 404);

        $field = 'add_'.$list;
        $id = (int) ($this->data[$field] ?? 0);

        if ($id === 0) {
            return;
        }

        if (in_array($id, $this->listIds($list), true)) {
            $this->warn('Продуктът вече е в списъка.');

            return;
        }

        if (count($this->listIds($list)) >= HomeLayoutService::MAX_PER_LIST) {
            $this->warn('Най-много 12 продукта в списък.');

            return;
        }

        $this->data[$list][(string) Str::uuid()] = ['product_id' => $id];
        $this->data[$field] = null;
    }

    #[Exposed]
    public function save(): void
    {
        $data = $this->data;
        $sections = array_values($data['sections'] ?? []);

        try {
            app(HomeLayoutService::class)->save(
                array_column($sections, 'key'),
                array_column(array_filter($sections, fn (array $s) => ! ($s['visible'] ?? false)), 'key'),
                $this->listIds('featured'),
                $this->listIds('popular'),
                $this->getAdmin(),
            );
        } catch (ValidationException $e) {
            foreach ($e->errors() as $list => $messages) {
                $this->addError("data.$list", $messages[0]);
                $this->warn($messages[0]);
            }

            return;
        }

        $this->rememberData();

        Notification::make()->title('Подредбата е запазена.')->success()->send();
    }

    public function getAdmin(): Admin
    {
        return Auth::guard('admin')->user();
    }

    /** @return list<int> */
    private function listIds(string $list): array
    {
        return array_values(array_map(fn (array $row) => (int) $row['product_id'], $this->data[$list] ?? []));
    }

    private function listIsEmpty(string $list): bool
    {
        return $this->listIds($list) === [];
    }

    private function warn(string $message): void
    {
        Notification::make()->title($message)->danger()->send();
    }

    /** @return array<int, string> id => "Name · SKU", for non-archived products */
    private function searchProducts(string $search): array
    {
        $like = '%'.str_replace(['%', '_'], ['\%', '\_'], trim($search)).'%';

        return Product::query()
            ->where('is_archived', false)
            ->where(fn ($q) => $q->where('name', 'ilike', $like)->orWhere('sku', 'ilike', $like))
            ->orderBy('name')
            ->limit(50)
            ->get(['id', 'name', 'sku'])
            ->mapWithKeys(fn (Product $p) => [$p->id => "{$p->name} · {$p->sku}"])
            ->all();
    }

    private function optionLabel(int $id): ?string
    {
        $p = Product::query()->find($id, ['id', 'name', 'sku']);

        return $p ? "{$p->name} · {$p->sku}" : null;
    }

    /** One list row: thumbnail, name, and "SKU" with the archived / missing flags of the demo. */
    private function productRow(int $id): string
    {
        $info = $this->productInfo()[$id] ?? null;

        if ($info === null) {
            return '<div class="astex-home-row"><div class="astex-thumb"></div><div><strong>Продуктът не съществува</strong></div></div>';
        }

        $thumb = $info['thumb'] ? '<img src="'.e($info['thumb']).'" alt="">' : '';
        $sku = e($info['sku']).($info['archived'] ? ' · Архивиран: не се показва във витрината' : '');

        return '<div class="astex-home-row"><div class="astex-thumb">'.$thumb.'</div><div><strong>'.e($info['name']).'</strong><div class="astex-muted">'.$sku.'</div></div></div>';
    }

    /** @return array<int, array{name: string, sku: string, archived: bool, thumb: ?string}> */
    private function productInfo(): array
    {
        if ($this->productInfo !== null) {
            return $this->productInfo;
        }

        $ids = array_merge($this->listIds('featured'), $this->listIds('popular'));

        return $this->productInfo = Product::query()->whereIn('id', $ids)->with('images')->get()
            ->mapWithKeys(fn (Product $p) => [$p->id => [
                'name' => $p->name,
                'sku' => $p->sku,
                'archived' => $p->is_archived,
                'thumb' => $p->mainImage()?->url('thumb'),
            ]])
            ->all();
    }
}
