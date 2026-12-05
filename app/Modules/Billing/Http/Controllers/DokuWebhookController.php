<?php

namespace App\Modules\Billing\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Billing\Services\ProcessDokuNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DokuWebhookController extends Controller
{
    public function handle(Request $request, ProcessDokuNotification $processor): JsonResponse
    {
        $result = $processor->handle(
            rawBody: $request->getContent(),
            headers: $request->headers->all(),
            requestTarget: '/'.ltrim($request->path(), '/'),
        );

        return response()->json([
            'status' => $result['status'],
            'message' => $result['message'],
        ], $result['http_status']);
    }
}
