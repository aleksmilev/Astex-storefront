<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Inquiries\InquiryRequest;
use App\Http\Requests\Inquiries\StoreContactInquiryRequest;
use App\Http\Requests\Inquiries\StoreQuestionInquiryRequest;
use App\Http\Requests\Inquiries\StoreQuoteInquiryRequest;
use App\Http\Requests\Inquiries\StoreWebsiteInquiryRequest;
use App\Models\Inquiry;
use App\Services\Baskets\BasketOwner;
use App\Services\Inquiries\InquiryService;
use Illuminate\Http\JsonResponse;

/** The four public lead forms. A filled honeypot gets the same 201 as a real submission and stores nothing. */
class InquiryController extends Controller
{
    public function __construct(private readonly InquiryService $inquiries) {}

    public function quote(StoreQuoteInquiryRequest $request): JsonResponse
    {
        return $this->respond($request, fn () => $this->inquiries->createQuote(BasketOwner::fromRequest($request), $request->fields()));
    }

    public function website(StoreWebsiteInquiryRequest $request): JsonResponse
    {
        return $this->respond($request, fn () => $this->inquiries->createWebsite($request->fields()));
    }

    public function question(StoreQuestionInquiryRequest $request): JsonResponse
    {
        return $this->respond($request, fn () => $this->inquiries->createQuestion($request->fields()));
    }

    public function contact(StoreContactInquiryRequest $request): JsonResponse
    {
        return $this->respond($request, fn () => $this->inquiries->createContact($request->fields()));
    }

    /** @param  callable(): Inquiry  $create */
    private function respond(InquiryRequest $request, callable $create): JsonResponse
    {
        if ($request->isBot()) {
            return $request->botResponse();
        }

        $inquiry = $create();

        return response()->json([
            'number' => $inquiry->number,
            'kind' => $inquiry->kind->value,
        ], 201)->header('Cache-Control', 'private, no-store');
    }
}
