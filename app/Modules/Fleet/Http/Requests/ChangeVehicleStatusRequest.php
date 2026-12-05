<?php

namespace App\Modules\Fleet\Http\Requests;

use App\Modules\Fleet\Enums\VehicleStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ChangeVehicleStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        $to = VehicleStatus::tryFrom((string) $this->input('status'));

        // Status tidak dikenal: biarkan rules() yang menolak dengan pesan validasi.
        return $to === null || $this->user()->can('changeStatus', [$this->route('vehicle'), $to]);
    }

    public function rules(): array
    {
        return [
            // Booked & Rented hanya dari alur reservation/rental, bukan input manual.
            'status' => ['required', Rule::in([
                VehicleStatus::Available->value,
                VehicleStatus::Maintenance->value,
                VehicleStatus::Lost->value,
            ])],
            'reason' => [
                Rule::requiredIf(fn () => in_array($this->input('status'), [VehicleStatus::Maintenance->value, VehicleStatus::Lost->value], true)),
                'nullable', 'string', 'max:255',
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'status.in' => 'Status hanya dapat diubah manual ke Tersedia, Maintenance, atau Hilang.',
            'reason.required' => 'Alasan wajib diisi untuk status Maintenance atau Hilang.',
        ];
    }

    public function targetStatus(): VehicleStatus
    {
        return VehicleStatus::from($this->validated('status'));
    }
}
