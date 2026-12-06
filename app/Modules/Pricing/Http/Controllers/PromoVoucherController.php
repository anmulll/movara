<?php

namespace App\Modules\Pricing\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Pricing\Models\PromoVoucher;
use App\Modules\Pricing\Services\PromoVoucherService;
use App\Modules\Reservation\Exceptions\ReservationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class PromoVoucherController extends Controller
{
    public function validateCode(Request $request, PromoVoucherService $service): JsonResponse
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:40'],
            'days' => ['required', 'integer', 'min:1'],
            'base_total' => ['required', 'numeric', 'min:0'],
        ]);

        try {
            $result = $service->evaluate($data['code'], (int) $data['days'], (float) $data['base_total']);

            return response()->json([
                'valid' => true,
                'code' => $result['voucher']->code,
                'name' => $result['voucher']->name,
                'discount_amount' => $result['discount_amount'],
                'message' => "Promo {$result['voucher']->code} berhasil diterapkan (-Rp ".number_format($result['discount_amount'], 0, ',', '.').').',
            ]);
        } catch (ReservationException $e) {
            return response()->json([
                'valid' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    public function store(Request $request): RedirectResponse
    {
        abort_unless($request->user()->can('pricing.manage-rules'), 403);

        $data = $request->validate([
            'code' => ['required', 'string', 'max:40', 'unique:promo_vouchers,code'],
            'name' => ['required', 'string', 'max:120'],
            'discount_type' => ['required', 'in:percent,fixed'],
            'discount_value' => ['required', 'numeric', 'min:1'],
            'min_days' => ['required', 'integer', 'min:1'],
            'max_discount' => ['nullable', 'numeric', 'min:0'],
            'quota' => ['nullable', 'integer', 'min:1'],
            'valid_until' => ['nullable', 'date'],
        ]);

        PromoVoucher::create([
            'code' => strtoupper(trim($data['code'])),
            'name' => $data['name'],
            'discount_type' => $data['discount_type'],
            'discount_value' => $data['discount_value'],
            'min_days' => $data['min_days'],
            'max_discount' => ($data['max_discount'] ?? null) ?: null,
            'quota' => ($data['quota'] ?? null) ?: null,
            'valid_from' => now(),
            'valid_until' => ($data['valid_until'] ?? null) ?: null,
            'is_active' => true,
            'created_by' => $request->user()->id,
        ]);

        return back()->with('success', 'Voucher promo baru berhasil ditambahkan.');
    }

    public function toggle(Request $request, PromoVoucher $voucher): RedirectResponse
    {
        abort_unless($request->user()->can('pricing.manage-rules'), 403);

        $voucher->update(['is_active' => ! $voucher->is_active]);

        return back()->with('success', "Status voucher {$voucher->code} diperbarui.");
    }
}
