<x-filament-widgets::widget>
    <x-filament::section>
        <div class="astex-welcome">
            <h2 class="astex-welcome-title">Добре дошли, {{ $name }}</h2>
            <div class="astex-welcome-links">
                <x-filament::button tag="a" :href="$ordersUrl" icon="heroicon-o-shopping-bag">Поръчки</x-filament::button>
                <x-filament::button tag="a" :href="$inquiriesUrl" color="gray" icon="heroicon-o-envelope">Запитвания</x-filament::button>
            </div>
        </div>
    </x-filament::section>
</x-filament-widgets::widget>
