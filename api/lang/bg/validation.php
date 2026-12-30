<?php

/*
 * Bulgarian validation messages.
 *
 * `required`, `max.string`, `email`, `regex` and the date messages follow the
 * demo wording (demo/cms-core.js `V`), see general plan 4.1. Every segment adds
 * its field labels to `attributes`, so messages read „Имейл“, not „email“.
 */
return [

    'accepted' => 'Трябва да приемете „:attribute“.',
    'accepted_if' => 'Трябва да приемете „:attribute“, когато :other е :value.',
    'active_url' => 'Въведете валиден адрес за „:attribute“.',
    'after' => '„:attribute“ трябва да е дата след :date.',
    'after_or_equal' => '„:attribute“ трябва да е дата след или равна на :date.',
    'alpha' => '„:attribute“ може да съдържа само букви.',
    'alpha_dash' => '„:attribute“ може да съдържа само букви, цифри, тирета и долни черти.',
    'alpha_num' => '„:attribute“ може да съдържа само букви и цифри.',
    'any_of' => '„:attribute“ е невалидно.',
    'array' => '„:attribute“ трябва да е списък.',
    'array_keys' => '„:attribute“ може да съдържа само следните ключове: :values.',
    'ascii' => '„:attribute“ може да съдържа само латински букви, цифри и символи.',
    'base64' => '„:attribute“ трябва да е валиден Base64 низ.',
    'before' => '„:attribute“ трябва да е дата преди :date.',
    'before_or_equal' => '„:attribute“ трябва да е дата преди или равна на :date.',
    'between' => [
        'array' => '„:attribute“ трябва да съдържа между :min и :max елемента.',
        'file' => '„:attribute“ трябва да е между :min и :max килобайта.',
        'numeric' => '„:attribute“ трябва да е между :min и :max.',
        'string' => '„:attribute“ трябва да е между :min и :max знака.',
    ],
    'boolean' => '„:attribute“ трябва да е вярно или грешно.',
    'can' => '„:attribute“ съдържа недопустима стойност.',
    'confirmed' => 'Потвърждението на „:attribute“ не съвпада.',
    'contains' => '„:attribute“ няма задължителна стойност.',
    'current_password' => 'Паролата е грешна.',
    'date' => 'Въведете валидна дата за „:attribute“.',
    'date_equals' => '„:attribute“ трябва да е дата, равна на :date.',
    'date_format' => 'Въведете „:attribute“ във формат :format.',
    'decimal' => '„:attribute“ трябва да има :decimal знака след десетичната запетая.',
    'declined' => '„:attribute“ трябва да бъде отказано.',
    'declined_if' => '„:attribute“ трябва да бъде отказано, когато :other е :value.',
    'different' => '„:attribute“ и :other трябва да са различни.',
    'digits' => '„:attribute“ трябва да съдържа :digits цифри.',
    'digits_between' => '„:attribute“ трябва да съдържа между :min и :max цифри.',
    'dimensions' => '„:attribute“ има невалидни размери на изображението.',
    'distinct' => '„:attribute“ съдържа повтаряща се стойност.',
    'doesnt_contain' => '„:attribute“ не трябва да съдържа: :values.',
    'doesnt_end_with' => '„:attribute“ не трябва да завършва с: :values.',
    'doesnt_start_with' => '„:attribute“ не трябва да започва с: :values.',
    'email' => 'Въведете валиден имейл за „:attribute“.',
    'encoding' => '„:attribute“ трябва да е в кодиране :encoding.',
    'ends_with' => '„:attribute“ трябва да завършва с едно от: :values.',
    'enum' => 'Избраната стойност за „:attribute“ е невалидна.',
    'exists' => 'Избраната стойност за „:attribute“ е невалидна.',
    'extensions' => '„:attribute“ трябва да е файл с разширение: :values.',
    'file' => '„:attribute“ трябва да е файл.',
    'filled' => 'Попълнете „:attribute“.',
    'gt' => [
        'array' => '„:attribute“ трябва да съдържа повече от :value елемента.',
        'file' => '„:attribute“ трябва да е по-голямо от :value килобайта.',
        'numeric' => '„:attribute“ трябва да е по-голямо от :value.',
        'string' => '„:attribute“ трябва да е по-дълго от :value знака.',
    ],
    'gte' => [
        'array' => '„:attribute“ трябва да съдържа поне :value елемента.',
        'file' => '„:attribute“ трябва да е поне :value килобайта.',
        'numeric' => '„:attribute“ трябва да е поне :value.',
        'string' => '„:attribute“ трябва да е поне :value знака.',
    ],
    'hex_color' => '„:attribute“ трябва да е валиден шестнадесетичен цвят.',
    'image' => '„:attribute“ трябва да е изображение.',
    'in' => 'Избраната стойност за „:attribute“ е невалидна.',
    'in_array' => '„:attribute“ трябва да съществува в :other.',
    'in_array_keys' => '„:attribute“ трябва да съдържа поне един от ключовете: :values.',
    'integer' => '„:attribute“ трябва да е цяло число.',
    'ip' => '„:attribute“ трябва да е валиден IP адрес.',
    'ipv4' => '„:attribute“ трябва да е валиден IPv4 адрес.',
    'ipv6' => '„:attribute“ трябва да е валиден IPv6 адрес.',
    'json' => '„:attribute“ трябва да е валиден JSON.',
    'list' => '„:attribute“ трябва да е списък.',
    'lowercase' => '„:attribute“ трябва да е с малки букви.',
    'lt' => [
        'array' => '„:attribute“ трябва да съдържа по-малко от :value елемента.',
        'file' => '„:attribute“ трябва да е по-малко от :value килобайта.',
        'numeric' => '„:attribute“ трябва да е по-малко от :value.',
        'string' => '„:attribute“ трябва да е по-късо от :value знака.',
    ],
    'lte' => [
        'array' => '„:attribute“ не трябва да съдържа повече от :value елемента.',
        'file' => '„:attribute“ трябва да е най-много :value килобайта.',
        'numeric' => '„:attribute“ трябва да е най-много :value.',
        'string' => '„:attribute“ трябва да е най-много :value знака.',
    ],
    'mac_address' => '„:attribute“ трябва да е валиден MAC адрес.',
    'max' => [
        'array' => '„:attribute“ не трябва да съдържа повече от :max елемента.',
        'file' => '„:attribute“ е твърде голямо (най-много :max килобайта).',
        'numeric' => '„:attribute“ не трябва да е по-голямо от :max.',
        'string' => '„:attribute“ е твърде дълго.',
    ],
    'max_digits' => '„:attribute“ не трябва да съдържа повече от :max цифри.',
    'mimes' => '„:attribute“ трябва да е файл от тип: :values.',
    'mimetypes' => '„:attribute“ трябва да е файл от тип: :values.',
    'min' => [
        'array' => '„:attribute“ трябва да съдържа поне :min елемента.',
        'file' => '„:attribute“ трябва да е поне :min килобайта.',
        'numeric' => '„:attribute“ трябва да е поне :min.',
        'string' => '„:attribute“ трябва да е поне :min знака.',
    ],
    'min_digits' => '„:attribute“ трябва да съдържа поне :min цифри.',
    'missing' => '„:attribute“ не трябва да присъства.',
    'missing_if' => '„:attribute“ не трябва да присъства, когато :other е :value.',
    'missing_unless' => '„:attribute“ не трябва да присъства, освен ако :other е :value.',
    'missing_with' => '„:attribute“ не трябва да присъства, когато има :values.',
    'missing_with_all' => '„:attribute“ не трябва да присъства, когато има :values.',
    'multiple_of' => '„:attribute“ трябва да е кратно на :value.',
    'not_in' => 'Избраната стойност за „:attribute“ е невалидна.',
    'not_regex' => '„:attribute“ е във невалиден формат.',
    'numeric' => '„:attribute“ трябва да е число.',
    'password' => [
        'letters' => '„:attribute“ трябва да съдържа поне една буква.',
        'mixed' => '„:attribute“ трябва да съдържа поне една главна и една малка буква.',
        'numbers' => '„:attribute“ трябва да съдържа поне една цифра.',
        'symbols' => '„:attribute“ трябва да съдържа поне един символ.',
        'uncompromised' => 'Тази „:attribute“ е изтекла при пробив на данни. Изберете друга.',
    ],
    'present' => '„:attribute“ трябва да присъства.',
    'present_if' => '„:attribute“ трябва да присъства, когато :other е :value.',
    'present_unless' => '„:attribute“ трябва да присъства, освен ако :other е :value.',
    'present_with' => '„:attribute“ трябва да присъства, когато има :values.',
    'present_with_all' => '„:attribute“ трябва да присъства, когато има :values.',
    'prohibited' => '„:attribute“ не е разрешено.',
    'prohibited_if' => '„:attribute“ не е разрешено, когато :other е :value.',
    'prohibited_if_accepted' => '„:attribute“ не е разрешено, когато :other е прието.',
    'prohibited_if_declined' => '„:attribute“ не е разрешено, когато :other е отказано.',
    'prohibited_unless' => '„:attribute“ не е разрешено, освен ако :other е в :values.',
    'prohibits' => '„:attribute“ не позволява присъствието на :other.',
    'regex' => '„:attribute“ е във невалиден формат.',
    'required' => 'Попълнете „:attribute“.',
    'required_array_keys' => '„:attribute“ трябва да съдържа: :values.',
    'required_if' => 'Попълнете „:attribute“, когато :other е :value.',
    'required_if_accepted' => 'Попълнете „:attribute“, когато :other е прието.',
    'required_if_declined' => 'Попълнете „:attribute“, когато :other е отказано.',
    'required_unless' => 'Попълнете „:attribute“, освен ако :other е в :values.',
    'required_with' => 'Попълнете „:attribute“, когато има :values.',
    'required_with_all' => 'Попълнете „:attribute“, когато има :values.',
    'required_without' => 'Попълнете „:attribute“, когато няма :values.',
    'required_without_all' => 'Попълнете „:attribute“, когато няма нито едно от :values.',
    'same' => '„:attribute“ и :other трябва да съвпадат.',
    'size' => [
        'array' => '„:attribute“ трябва да съдържа :size елемента.',
        'file' => '„:attribute“ трябва да е :size килобайта.',
        'numeric' => '„:attribute“ трябва да е :size.',
        'string' => '„:attribute“ трябва да е :size знака.',
    ],
    'starts_with' => '„:attribute“ трябва да започва с едно от: :values.',
    'string' => '„:attribute“ трябва да е текст.',
    'timezone' => '„:attribute“ трябва да е валидна часова зона.',
    'unique' => '„:attribute“ вече е заето.',
    'uploaded' => 'Качването на „:attribute“ не успя.',
    'uppercase' => '„:attribute“ трябва да е с главни букви.',
    'url' => 'Въведете валиден адрес за „:attribute“.',
    'ulid' => '„:attribute“ трябва да е валиден ULID.',
    'uuid' => '„:attribute“ трябва да е валиден UUID.',

    /*
    |--------------------------------------------------------------------------
    | Custom Validation Language Lines
    |--------------------------------------------------------------------------
    */

    'custom' => [
        'attribute-name' => [
            'rule-name' => 'custom-message',
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Custom Validation Attributes
    |--------------------------------------------------------------------------
    |
    | Field labels used in messages. Each segment adds its own fields here.
    |
    */

    'attributes' => [
        'name' => 'Име',
        'email' => 'Имейл',
        'phone' => 'Телефон',
        'password' => 'Парола',
        'message' => 'Съобщение',
        'company' => 'Фирма',
        'site_type' => 'Какъв сайт ви трябва',
        'subject' => 'Тема',
        'product_id' => 'Продукт',
    ],

];
