<?php

namespace App\Modules\Rental\Http\Requests;

use App\Modules\Fleet\Enums\VehicleCondition;
use App\Modules\Rental\Models\RentalTransaction;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PickupRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('pickup', [RentalTransaction::class, $this->route('reservation')]);
    }

    public function rules(): array
    {
        return [
            'odometer_km' => ['required', 'integer', 'min:0', 'max:9999999'],
            'condition' => ['required', Rule::enum(VehicleCondition::class)],
            'fuel_level_percent' => ['nullable', 'integer', 'between:0,100'],
            'checklist' => ['nullable', 'array'],
            'checklist.*' => ['boolean'],
            'notes' => ['nullable', 'string', 'max:2000'],
            // Dokumentasi kendaraan wajib minimal 1 foto (PR-004).
            'photos' => ['required', 'array', 'min:1', 'max:10'],
            'photos.*' => ['file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ];
    }

    public function messages(): array
    {
        return [
            'photos.required' => 'Minimal satu foto dokumentasi kendaraan wajib diunggah.',
            'photos.min' => 'Minimal satu foto dokumentasi kendaraan wajib diunggah.',
            'photos.max' => 'Maksimal 10 foto per inspeksi.',
            'photos.*.mimes' => 'Foto harus berformat JPG, PNG, atau WEBP.',
            'photos.*.max' => 'Ukuran setiap foto maksimal 5 MB.',
            'fuel_level_percent.between' => 'Level bahan bakar harus antara 0 sampai 100 persen.',
        ];
    }

    public function attributes(): array
    {
        return [
            'odometer_km' => 'kilometer',
            'condition' => 'kondisi kendaraan',
            'fuel_level_percent' => 'level bahan bakar',
            'notes' => 'catatan',
        ];
    }
}
