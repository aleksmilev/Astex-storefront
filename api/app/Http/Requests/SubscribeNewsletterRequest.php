<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class SubscribeNewsletterRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'email' => ['required', 'string', 'email:filter', 'max:254'],
            // Honeypot: real visitors never see this field. A filled value is answered as success without storing anything.
            'website' => ['nullable', 'string'],
        ];
    }

    public function messages(): array
    {
        return [
            'email.required' => 'Въведете имейл адрес.',
            'email.email' => 'Въведете валиден имейл адрес.',
            'email.max' => 'Имейл адресът е твърде дълъг.',
        ];
    }

    public function isBot(): bool
    {
        return filled($this->input('website'));
    }
}
