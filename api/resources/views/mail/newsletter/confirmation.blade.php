<x-mail::message>
# Потвърдете абонамента си

Получихме заявка за абонамент за оферти и нови цени от Astex. Потвърдете адреса си с бутона по-долу.

<x-mail::button :url="$confirmUrl">
Потвърждавам абонамента
</x-mail::button>

Ако не сте се абонирали вие, просто пренебрегнете това съобщение.

<x-slot:subcopy>
<a href="{{ $unsubscribeUrl }}">Отписване</a>
</x-slot:subcopy>
</x-mail::message>
