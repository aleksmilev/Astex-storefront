<x-filament-panels::page>
    <x-filament::section heading="Акаунт">
        <p><strong>{{ $this->getAdmin()->name }}</strong> · {{ $this->getAdmin()->email }}</p>
        <p class="astex-muted">Последен вход: {{ $this->previousLogin() }}</p>

        <form method="post" action="{{ filament()->getLogoutUrl() }}" class="astex-account-logout">
            @csrf
            <x-filament::button type="submit" color="gray">Изход</x-filament::button>
        </form>
    </x-filament::section>

    <x-filament::section heading="Смяна на паролата">
        <form wire:submit="changePassword" class="astex-account-form">
            {{ $this->form }}

            <div>
                <x-filament::button type="submit">Смени паролата</x-filament::button>
            </div>
        </form>
    </x-filament::section>
</x-filament-panels::page>
