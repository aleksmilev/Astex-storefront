<x-mail::message>
# Нова парола

Здравейте, {{ \App\Support\MailText::plain($name) }}! Получихме заявка за нова парола за вашия профил в Astex.

<x-mail::button :url="$url">
Задай нова парола
</x-mail::button>

Връзката е валидна {{ $minutes }} минути.

Ако не сте поискали нова парола, игнорирайте този имейл.

<x-slot:subcopy>
Ако бутонът не работи, копирайте този адрес в браузъра си: {{ $url }}
</x-slot:subcopy>
</x-mail::message>
