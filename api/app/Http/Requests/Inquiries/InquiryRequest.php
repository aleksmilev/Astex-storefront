<?php

namespace App\Http\Requests\Inquiries;

use App\Enums\InquiryKind;
use App\Rules\BgPhone;
use App\Services\Inquiries\InquiryService;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;

/**
 * Base of the four public lead forms. All of them share the contact fields, the honeypot and the phone rule.
 * A filled honeypot is answered like a success even when other fields are invalid, so bots get no signal.
 */
abstract class InquiryRequest extends FormRequest
{
    /** Letters, digits, spaces and + - ( ), 6–20 characters. */
    public const PHONE_RULE = 'regex:'.BgPhone::PATTERN;

    abstract public function kind(): InquiryKind;

    /** @return array<string, mixed> */
    abstract protected function kindRules(): array;

    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:220'],
            'company' => ['nullable', 'string', 'max:220'],
            'email' => ['bail', 'required', 'string', 'email:filter', 'regex:/^\S+@\S+\.\S+$/', 'max:254'],
            // Honeypot: real visitors never see this field (same name as the newsletter band).
            'website' => ['nullable', 'string'],
            ...$this->kindRules(),
        ];
    }

    /** The phone rule for a form where the phone is optional. */
    protected function optionalPhone(): array
    {
        return ['nullable', 'string', self::PHONE_RULE];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'email.regex' => 'Въведете валиден имейл за „Имейл“.',
            'phone.regex' => 'Въведете валиден телефон за „Телефон“.',
            'message.max' => '„:attribute“ е твърде дълго.',
        ];
    }

    public function isBot(): bool
    {
        return filled($this->input('website'));
    }

    /** @return array<string, mixed> The validated fields without the honeypot. */
    public function fields(): array
    {
        return collect($this->validated())->except('website')->all();
    }

    protected function failedValidation(Validator $validator): void
    {
        if ($this->isBot()) {
            throw new HttpResponseException($this->botResponse());
        }

        parent::failedValidation($validator);
    }

    public function botResponse(): JsonResponse
    {
        return response()->json([
            'number' => app(InquiryService::class)->fakeNumber($this->kind()),
            'kind' => $this->kind()->value,
        ], 201);
    }
}
