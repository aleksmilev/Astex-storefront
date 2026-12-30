<?php

namespace App\Http\Requests;

use App\Rules\AllowedImage;
use Illuminate\Foundation\Http\FormRequest;

class EditorImageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return ['image' => ['required', 'file', new AllowedImage]];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'image.required' => AllowedImage::UNREADABLE_MESSAGE,
            'image.file' => AllowedImage::UNREADABLE_MESSAGE,
            'image.uploaded' => AllowedImage::SIZE_MESSAGE,
        ];
    }
}
