<?php

namespace App\Filament\Resources\InquiryResource\Pages;

use App\Enums\InquiryKind;
use App\Enums\InquiryStatus;
use App\Filament\Resources\InquiryResource;
use App\Filament\Support\NavBadge;
use App\Filament\Support\OptimisticLock;
use App\Filament\Support\StaleRecordException;
use App\Models\Inquiry;
use App\Models\Product;
use App\Services\Inquiries\InquiryLinks;
use App\Services\Inquiries\InquiryService;
use App\Support\SofiaDate;
use Filament\Actions\Action;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Infolists\Components\TextEntry;
use Filament\Infolists\Components\ViewEntry;
use Filament\Notifications\Notification;
use Filament\Resources\Pages\ViewRecord;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\EmbeddedSchema;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Support\HtmlString;

/**
 * The inquiry detail (rules 12–13): read-only customer data and items, the «Обработка» form (status and
 * internal note, optimistic lock) and the «История». Saving goes through InquiryService::process().
 */
class ViewInquiry extends ViewRecord
{
    use OptimisticLock {
        withLockToken as private lockTokenInto;
    }

    protected static string $resource = InquiryResource::class;

    public function mount(int|string $record): void
    {
        parent::mount($record);

        $this->fillProcessingForm();
    }

    public function getTitle(): string|Htmlable
    {
        return "{$this->inquiry()->kind->label()} {$this->inquiry()->number}";
    }

    public function getSubheading(): string|Htmlable|null
    {
        return 'Получено на '.SofiaDate::format($this->inquiry()->created_at);
    }

    private function inquiry(): Inquiry
    {
        /** @var Inquiry */
        return $this->getRecord();
    }

    private function fillProcessingForm(): void
    {
        $inquiry = $this->inquiry();

        $this->form->fill($this->lockTokenInto([
            'status' => $inquiry->status->value,
            'admin_note' => $inquiry->admin_note,
        ]));
    }

    public function defaultForm(Schema $schema): Schema
    {
        return $schema
            ->columns(1)
            ->model($this->getRecord())
            ->operation('edit')
            ->statePath('data');
    }

    public function form(Schema $schema): Schema
    {
        return $schema->components([
            Section::make('Обработка')->schema([
                Select::make('status')
                    ->label('Статус')
                    ->options(collect(InquiryStatus::cases())->mapWithKeys(fn (InquiryStatus $s) => [$s->value => $s->label()])->all())
                    ->required()
                    ->selectablePlaceholder(false)
                    ->native(false),
                Textarea::make('admin_note')
                    ->label('Вътрешна бележка')
                    ->helperText('Вижда се само от администратора.')
                    ->rows(4)
                    ->maxLength(2000),
                static::field(),
            ]),
        ]);
    }

    public function infolist(Schema $schema): Schema
    {
        return $schema
            ->columns(1)
            ->components([
                Section::make('Данни от клиента')
                    ->columns(2)
                    ->schema([
                        TextEntry::make('name')->label('Име'),
                        TextEntry::make('company')->label('Фирма')->placeholder('—'),
                        TextEntry::make('phone')
                            ->label('Телефон')
                            ->placeholder('—')
                            ->html()
                            ->formatStateUsing(fn (?string $state): HtmlString => new HtmlString(
                                '<a href="tel:'.e(preg_replace('/[^0-9+]/', '', $state)).'" aria-label="'.e('Обади се на '.$state).'" class="astex-link">'.e($state).'</a>',
                            ))
                            ->visible(fn (Inquiry $record): bool => filled($record->phone)),
                        TextEntry::make('phone_missing')->label('Телефон')->state('—')->visible(fn (Inquiry $record): bool => blank($record->phone)),
                        TextEntry::make('email')
                            ->label('Имейл')
                            ->html()
                            ->formatStateUsing(fn (string $state): HtmlString => new HtmlString(
                                '<a href="mailto:'.e($state).'" aria-label="'.e('Изпрати имейл до '.$state).'" class="astex-link">'.e($state).'</a>',
                            )),
                        TextEntry::make('site_type')
                            ->label('Вид сайт')
                            ->formatStateUsing(fn ($state): string => $state->label())
                            ->visible(fn (Inquiry $record): bool => $record->kind === InquiryKind::Website),
                        TextEntry::make('subject')
                            ->label('Тема')
                            ->formatStateUsing(fn ($state): string => $state->label())
                            ->visible(fn (Inquiry $record): bool => $record->kind === InquiryKind::Contact),
                        TextEntry::make('product')
                            ->label('Продукт')
                            ->state(fn (Inquiry $record): HtmlString => $this->productLink($record))
                            ->html()
                            ->visible(fn (Inquiry $record): bool => $record->kind === InquiryKind::Question),
                        TextEntry::make('customer_account')
                            ->label('Клиентски профил')
                            ->state(fn (Inquiry $record): ?string => method_exists($record, 'customer') ? $record->customer?->email : null)
                            ->visible(fn (Inquiry $record): bool => $record->customer_id !== null && method_exists($record, 'customer')),
                        TextEntry::make('message')
                            ->label('Съобщение')
                            ->placeholder('—')
                            ->columnSpanFull()
                            ->extraAttributes(['class' => 'whitespace-pre-line']),
                    ]),
                Section::make('Заявени артикули')
                    ->schema([ViewEntry::make('items')->hiddenLabel()->view('filament.inquiries.items')])
                    ->visible(fn (Inquiry $record): bool => $record->kind === InquiryKind::Quote && $record->items()->exists()),
            ]);
    }

    public function historyInfolist(Schema $schema): Schema
    {
        return $schema
            ->record($this->getRecord())
            ->components([
                Section::make('История')->schema([ViewEntry::make('events')->hiddenLabel()->view('filament.inquiries.history')]),
            ]);
    }

    public function content(Schema $schema): Schema
    {
        return $schema->components([
            $this->getInfolistContentComponent(),
            Form::make([EmbeddedSchema::make('form')])
                ->id('form')
                ->livewireSubmitHandler('save')
                ->footer([
                    Actions::make([
                        Action::make('save')->label('Запази промените')->submit('save')->keyBindings(['mod+s']),
                    ])->key('form-actions'),
                ]),
            EmbeddedSchema::make('historyInfolist'),
        ]);
    }

    public function save(): void
    {
        $data = $this->form->getState();

        try {
            $inquiry = app(InquiryService::class)->process(
                $this->inquiry(),
                ['status' => $data['status'] ?? null, 'admin_note' => $data['admin_note'] ?? null],
                auth('admin')->user(),
                $this->data['lock_updated_at'] ?? null,
            );
        } catch (StaleRecordException $e) {
            $e->notification()->send();

            return;
        }

        NavBadge::forget('requests.new');
        $this->record = $inquiry->fresh();
        $this->fillProcessingForm();

        Notification::make()->title('Запитването е обновено.')->success()->send();
    }

    /** The product as a storefront link (new tab), with a note when it is archived. */
    private function productLink(Inquiry $inquiry): HtmlString
    {
        $product = $inquiry->product;

        if ($product === null) {
            return new HtmlString('—');
        }

        $url = app(InquiryLinks::class)->productUrl($product->slug);
        $html = '<a href="'.e($url).'" target="_blank" rel="noopener" class="astex-link">'.e($product->name).'</a> ('.e($product->sku).')';

        if (! $product->exists || ! Product::query()->visible()->whereKey($product->getKey())->exists()) {
            $html .= '<br><span class="astex-muted">Този продукт е архивиран.</span>';
        }

        return new HtmlString($html);
    }
}
