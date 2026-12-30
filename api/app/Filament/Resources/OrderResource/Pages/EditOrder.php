<?php

namespace App\Filament\Resources\OrderResource\Pages;

use App\Enums\OrderStatus;
use App\Filament\Resources\OrderResource;
use App\Filament\Support\OptimisticLock;
use App\Filament\Support\StaleRecordException;
use App\Models\Order;
use App\Services\Orders\OrderProcessor;
use App\Support\SofiaDate;
use Filament\Actions\Action;
use Filament\Forms\Components\Checkbox;
use Filament\Forms\Components\DatePicker;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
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
 * The order detail (rule 36): the read-only items, totals and customer data, the «Обработка на поръчката» form
 * (optimistic lock) and the «История». Saving goes through OrderProcessor::update().
 */
class EditOrder extends ViewRecord
{
    use OptimisticLock {
        withLockToken as private lockTokenInto;
    }

    protected static string $resource = OrderResource::class;

    public function mount(int|string $record): void
    {
        parent::mount($record);

        $this->fillProcessingForm();
    }

    protected function getHeaderActions(): array
    {
        return [
            Action::make('print')
                ->label('Печат')
                ->icon('heroicon-o-printer')
                ->color('gray')
                ->url(fn (): string => route('filament.admin.orders.print', ['order' => $this->getRecord()]))
                ->openUrlInNewTab(),
        ];
    }

    public function getTitle(): string|Htmlable
    {
        return "Поръчка #{$this->order()->number}";
    }

    public function getSubheading(): string|Htmlable|null
    {
        return 'Получена на '.SofiaDate::format($this->order()->created_at);
    }

    private function order(): Order
    {
        /** @var Order */
        return $this->getRecord();
    }

    private function fillProcessingForm(): void
    {
        $order = $this->order();

        $this->form->fill($this->lockTokenInto([
            'status' => $order->status->value,
            'shipment_ref' => $order->shipment_ref,
            'proforma_number' => $order->proforma_number,
            'is_paid' => $order->is_paid,
            'paid_on' => $order->paid_on?->toDateString(),
            'admin_note' => $order->admin_note,
            'notify_customer' => true,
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
            Section::make('Обработка на поръчката')->columns(2)->schema([
                Select::make('status')
                    ->label('Статус')
                    ->options(collect(OrderStatus::cases())->mapWithKeys(fn (OrderStatus $s) => [$s->value => $s->label()])->all())
                    ->required()
                    ->selectablePlaceholder(false)
                    ->native(false)
                    ->live(),
                Checkbox::make('notify_customer')
                    ->label('Уведоми клиента по имейл')
                    ->visible(fn (): bool => $this->willNotifyCustomer())
                    ->inline(false),
                TextInput::make('shipment_ref')->label('Номер на пратка (по желание)')->maxLength(120),
                TextInput::make('proforma_number')->label('Проформа №')->maxLength(40),
                Checkbox::make('is_paid')
                    ->label('Платена')
                    ->live()
                    ->afterStateUpdated(function (bool $state, callable $get, callable $set): void {
                        if ($state && blank($get('paid_on'))) {
                            $set('paid_on', SofiaDate::today());
                        }
                    }),
                DatePicker::make('paid_on')
                    ->label('Платена на')
                    ->timezone(config('shop.business_timezone'))
                    ->visible(fn (callable $get): bool => (bool) $get('is_paid')),
                Textarea::make('admin_note')
                    ->label('Вътрешна бележка')
                    ->helperText('Вижда се само от администратора.')
                    ->rows(4)
                    ->maxLength(2000)
                    ->validationMessages(['max' => '„Вътрешна бележка“ е твърде дълго.'])
                    ->columnSpanFull(),
                static::field(),
            ]),
        ]);
    }

    /** The checkbox shows when the chosen status differs from the saved one and is one the customer is told about. */
    private function willNotifyCustomer(): bool
    {
        $chosen = OrderStatus::tryFrom((string) ($this->data['status'] ?? ''));

        return $chosen !== null && $chosen !== $this->order()->status && $chosen->notifiesCustomer();
    }

    public function infolist(Schema $schema): Schema
    {
        return $schema
            ->columns(1)
            ->components([
                Section::make('Поръчани артикули')
                    ->schema([ViewEntry::make('items')->hiddenLabel()->view('filament.orders.items-table')]),
                Section::make('Данни от клиента')
                    ->columns(2)
                    ->schema([
                        TextEntry::make('customer_name')->label('Име'),
                        TextEntry::make('company')->label('Фирма')->placeholder('—'),
                        TextEntry::make('phone')
                            ->label('Телефон')
                            ->html()
                            ->formatStateUsing(fn (string $state): HtmlString => new HtmlString(
                                '<a href="tel:'.e(preg_replace('/[^0-9+]/', '', $state)).'" aria-label="'.e('Обади се на '.$state).'" class="astex-link">'.e($state).'</a>',
                            )),
                        TextEntry::make('email')
                            ->label('Имейл')
                            ->html()
                            ->formatStateUsing(fn (string $state): HtmlString => new HtmlString(
                                '<a href="mailto:'.e($state).'" aria-label="'.e('Изпрати имейл до '.$state).'" class="astex-link">'.e($state).'</a>',
                            )),
                        TextEntry::make('delivery')
                            ->label('Доставка')
                            ->state(fn (Order $record): string => $record->delivery_method->label().', '.$record->city),
                        TextEntry::make('address')->label('Адрес')->placeholder('—'),
                        TextEntry::make('customer_account')
                            ->label('Клиентски профил')
                            ->state(fn (Order $record): string => $record->customer?->email ?? 'Гост'),
                        TextEntry::make('eik')->label('ЕИК')->visible(fn (Order $record): bool => filled($record->eik)),
                        TextEntry::make('notes')
                            ->label('Допълнителна информация')
                            ->columnSpanFull()
                            ->extraAttributes(['class' => 'whitespace-pre-line'])
                            ->visible(fn (Order $record): bool => filled($record->notes)),
                    ]),
            ]);
    }

    public function historyInfolist(Schema $schema): Schema
    {
        return $schema
            ->record($this->getRecord())
            ->components([
                Section::make('История')->schema([ViewEntry::make('events')->hiddenLabel()->view('filament.orders.history')]),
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

    /** Moving an order away from «Отказана» or «Доставена» asks first (rule 38); everything else saves at once. */
    public function save(): void
    {
        $this->form->validate();

        if ($this->needsConfirmation()) {
            $this->mountAction('confirmSave');

            return;
        }

        $this->persist();
    }

    public function confirmSaveAction(): Action
    {
        return Action::make('confirmSave')
            ->requiresConfirmation()
            ->modalHeading('Сигурни ли сте?')
            ->modalDescription(fn (): string => 'Поръчката е '.mb_strtolower($this->order()->status->label()).'.')
            ->modalSubmitActionLabel('Запази')
            ->action(fn () => $this->persist());
    }

    private function needsConfirmation(): bool
    {
        $chosen = OrderStatus::tryFrom((string) ($this->data['status'] ?? ''));
        $current = $this->order()->status;

        return $chosen !== null && $chosen !== $current && in_array($current, [OrderStatus::Cancelled, OrderStatus::Delivered], true);
    }

    private function persist(): void
    {
        $data = $this->form->getState();

        try {
            $order = app(OrderProcessor::class)->update(
                $this->order(),
                [
                    'status' => $data['status'] ?? null,
                    'shipment_ref' => $data['shipment_ref'] ?? null,
                    'proforma_number' => $data['proforma_number'] ?? null,
                    'is_paid' => $data['is_paid'] ?? false,
                    'paid_on' => $data['paid_on'] ?? null,
                    'admin_note' => $data['admin_note'] ?? null,
                    'notify_customer' => $data['notify_customer'] ?? false,
                ],
                auth('admin')->user(),
                $this->data['lock_updated_at'] ?? null,
            );
        } catch (StaleRecordException $e) {
            $e->notification()->send();

            return;
        }

        $this->record = $order->fresh();
        $this->fillProcessingForm();

        Notification::make()->title('Поръчката е обновена.')->success()->send();
    }
}
