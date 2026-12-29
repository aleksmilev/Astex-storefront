<?php

namespace App\Filament\Pages;

use App\Filament\Support\ImageUpload;
use App\Filament\Support\Nav;
use App\Models\Admin;
use App\Services\Content\ContentRegistry;
use App\Services\Content\ContentRepository;
use Filament\Actions\Action;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Notifications\Notification;
use Filament\Pages\Page;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\Html;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Components\Attributes\Exposed;
use Filament\Support\Components\Attributes\Unexposed;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

/**
 * «Текстове на сайта»: registry-driven forms for every editable text and image group. The fallback for the visual
 * editor (segment 15): one collapsible section per group, saved and reset on its own through ContentRepository.
 *
 * Form state is `data.{group}.{field}`. Registry keys contain dots, which clash with state paths, so dots are
 * written as `__` ({@see self::state()}). Fields shared by two groups (phone, email) are stored once; saving one
 * group refreshes the other group's copy.
 *
 * @property-read Schema $form
 */
class SiteTexts extends Page
{
    /** @var array<string, mixed>|null */
    public ?array $data = [];

    protected static ?string $navigationLabel = 'Текстове на сайта';

    protected static ?string $title = 'Текстове на сайта';

    protected static string|\UnitEnum|null $navigationGroup = Nav::GROUP_SHOP;

    protected static ?int $navigationSort = Nav::SITE_TEXTS;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-language';

    protected string $view = 'filament.pages.site-texts';

    #[Unexposed]
    public function mount(): void
    {
        $this->form->fill($this->stateFor(app(ContentRegistry::class)->groups()));
    }

    public function getSubheading(): ?string
    {
        return 'Редактирайте текстовете и снимките на сайта по групи. Всяка група се запазва отделно.';
    }

    #[Unexposed]
    public function defaultForm(Schema $schema): Schema
    {
        return $schema->statePath('data');
    }

    #[Unexposed]
    public function form(Schema $schema): Schema
    {
        $registry = app(ContentRegistry::class);

        return $schema->components(array_map(fn (array $group) => $this->groupSection($registry, $group), $registry->groups()));
    }

    /** @param  array<string, mixed>  $group */
    private function groupSection(ContentRegistry $registry, array $group): Section
    {
        $id = $group['id'];
        $g = self::state($id);
        $components = [];

        foreach ($group['fields'] as $field) {
            if (isset($field['heading'])) {
                $components[] = Html::make('<h4 class="astex-subheading">'.e($field['heading']).'</h4>');

                continue;
            }

            $path = $g.'.'.self::state($field['key']);
            $input = $field['type'] === 'long'
                ? Textarea::make($path)->rows($field['max'] > 200 ? 4 : 2)
                : TextInput::make($path)->type(in_array($field['type'], ['tel', 'email'], true) ? $field['type'] : 'text');

            // The demo messages come from ContentRepository, so no Filament required()/max rules.
            $components[] = $input->label($field['label'])->markAsRequired()->extraInputAttributes(['maxlength' => $field['max']]);
        }

        foreach ($group['images'] ?? [] as $slot) {
            $path = $g.'.'.self::state('img.'.$slot['key']);
            $components[] = ImageUpload::make($path, 'content', $slot['label'])->hint('JPG, PNG, WebP, AVIF · до 15 MB');
            $components[] = TextInput::make($path.'__alt')->label('Алтернативен текст')
                ->helperText(ImageUpload::ALT_HINT)->extraInputAttributes(['maxlength' => 250]);
        }

        $components[] = Actions::make([
            Action::make('save_'.$g)->label('Запази')->action(fn () => $this->saveGroup($id)),
            Action::make('reset_'.$g)->label('Върни по подразбиране')->color('gray')
                ->requiresConfirmation()
                ->modalHeading('Върни по подразбиране')
                ->modalDescription('Текстовете и снимките в групата „'.$group['title'].'“ ще бъдат върнати към стандартните.')
                ->modalSubmitActionLabel('Върни')
                ->action(fn () => $this->resetGroup($id)),
        ]);

        return Section::make($group['title'])->collapsible()->collapsed()->schema($components);
    }

    #[Exposed]
    public function saveGroup(string $id): void
    {
        $registry = app(ContentRegistry::class);
        $group = $registry->group($id);
        abort_if($group === null, 404);

        $g = self::state($id);
        $texts = [];
        foreach ($registry->fields($id) as $field) {
            $texts[$field['key']] = (string) ($this->data[$g][self::state($field['key'])] ?? '');
        }

        $images = [];
        foreach ($registry->imageSlots($id) as $slot) {
            $key = self::state('img.'.$slot['key']);
            $path = $this->data[$g][$key] ?? '';
            $images[$slot['key']] = [
                'path' => is_array($path) ? (string) reset($path) : (string) $path,
                'alt' => (string) ($this->data[$g][$key.'__alt'] ?? ''),
            ];
        }

        try {
            app(ContentRepository::class)->saveGroup($id, $texts, $images, $this->getAdmin());
        } catch (ValidationException $e) {
            foreach ($e->errors() as $key => $messages) {
                $this->addError('data.'.$g.'.'.self::state(isset($texts[$key]) ? $key : 'img.'.$key), $messages[0]);
            }

            return;
        }

        $this->reloadAfterSave($id);

        Notification::make()->title('Промените са запазени.')->success()->send();
    }

    #[Exposed]
    public function resetGroup(string $id): void
    {
        abort_if(app(ContentRegistry::class)->group($id) === null, 404);

        app(ContentRepository::class)->resetGroup($id, $this->getAdmin());
        $this->reloadAfterSave($id);

        Notification::make()->title('Върнато е по подразбиране.')->success()->send();
    }

    public function getAdmin(): Admin
    {
        return Auth::guard('admin')->user();
    }

    /**
     * Reloads the saved group and every other group that shows one of its shared keys. Other groups keep
     * whatever the admin has typed so far.
     */
    private function reloadAfterSave(string $id): void
    {
        $registry = app(ContentRegistry::class);
        $keys = array_column($registry->fields($id), 'key');
        $groups = [$registry->group($id)];

        foreach ($registry->groups() as $other) {
            if ($other['id'] !== $id && array_intersect($keys, array_column($registry->fields($other['id']), 'key')) !== []) {
                $groups[] = $other;
            }
        }

        foreach ($this->stateFor($groups, $keys, $id) as $g => $values) {
            foreach ($values as $k => $v) {
                $this->data[$g][$k] = $v;
            }
        }

        $this->form->fill($this->data);
    }

    /**
     * @param  list<array<string, mixed>>  $groups
     * @param  list<string>|null  $onlyKeys  for groups other than $fullGroup: only these text keys
     * @return array<string, array<string, mixed>>
     */
    private function stateFor(array $groups, ?array $onlyKeys = null, ?string $fullGroup = null): array
    {
        $repo = app(ContentRepository::class);
        $state = [];

        foreach ($groups as $group) {
            $merged = $repo->group($group['id']);
            $all = $onlyKeys === null || $group['id'] === $fullGroup;
            $values = [];

            foreach ($merged['texts'] as $key => $value) {
                if ($all || in_array($key, $onlyKeys, true)) {
                    $values[self::state($key)] = $value;
                }
            }

            if ($all) {
                foreach ($merged['images'] as $key => $image) {
                    $values[self::state('img.'.$key)] = $image['path'];
                    $values[self::state('img.'.$key).'__alt'] = $image['alt'];
                }
            }

            $state[self::state($group['id'])] = $values;
        }

        return $state;
    }

    /** Registry ids and keys use dots; Filament state paths cannot. */
    private static function state(string $key): string
    {
        return str_replace('.', '__', $key);
    }
}
