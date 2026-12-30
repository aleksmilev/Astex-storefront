<x-mail::message>
# Потвърдете имейла си

Здравейте, {{ \App\Support\MailText::plain($name) }}! Потвърдете имейл адреса си с бутона по-долу.

<x-mail::button :url="$url">
Потвърди имейла
</x-mail::button>

Връзката е валидна {{ $minutes }} минути.

Ако не сте създавали профил в Astex, пренебрегнете този имейл.

<x-slot:subcopy>
Ако бутонът не работи, копирайте този адрес в браузъра си: {{ $url }}
</x-slot:subcopy>
</x-mail::message>
