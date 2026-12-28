<x-filament-panels::page>
    @include('filament.products.hint', ['text' => 'Промоциите се изчисляват по календарната дата в София. Началната и крайната дата са включени.'])
    @include('filament.products.hint', ['text' => $this->statsLine()])

    {{ $this->table }}
</x-filament-panels::page>
