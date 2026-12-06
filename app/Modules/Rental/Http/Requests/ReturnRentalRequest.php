<?php

namespace App\Modules\Rental\Http\Requests;

use App\Modules\Fleet\Enums\VehicleCondition;
use App\Modules\Rental\Enums\ChargeType;
use App\Modules\Rental\Enums\DamageSeverity;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReturnRentalRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('return', $this->route('rental'));
    }

    public function rules(): array
    {
        $startKm = $this->route('rental')->start_odometer_km;

        return [
            'odometer_km' => ['required', 'integer', 'min:'.$startKm, 'max:9999999'],
            'condition' => ['required', Rule::enum(VehicleCondition::class)],
            'fuel_level_percent' => ['nullable', 'integer', 'between:0,100'],
            'checklist' => ['nullable', 'array'],
            'checklist.*' => ['boolean'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'return_branch_id' => [
                'nullable', 'integer', Rule::exists('branches', 'id'),
                function (string $attribute, mixed $value, \Closure $fail) {
                    if ($value !== null && ! $this->user()->canAccessBranch((int) $value)) {
                        $fail('Anda tidak memiliki akses ke cabang pengembalian ini.');
                    }
                },
            ],
            'photos' => ['required', 'array', 'min:1', 'max:10'],
            'photos.*' => ['file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],

            'damages' => ['nullable', 'array', 'max:20'],
            'damages.*.severity' => ['required', Rule::enum(DamageSeverity::class)],
            'damages.*.part' => ['nullable', 'string', 'max:100'],
            'damages.*.description' => ['required', 'string', 'max:1000'],
            'damages.*.estimated_cost' => ['nullable', 'numeric', 'min:0', 'max:999999999999'],
            'damages.*.charge' => ['sometimes', 'boolean'],
            'damages.*.photos' => ['nullable', 'array', 'max:5'],
            'damages.*.photos.*' => ['file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],

            // OPEN: nominal denda/biaya diinput petugas sampai rumus tarif ditetapkan PM (lihat decision log).
            'charges' => ['nullable', 'array', 'max:20'],
            'charges.*.type' => ['required', Rule::enum(ChargeType::class)],
            'charges.*.description' => ['required', 'string', 'max:255'],
            'charges.*.amount' => ['required', 'numeric', 'gt:0', 'max:999999999999'],
        ];
    }

    public function messages(): array
    {
        return [
            'odometer_km.min' => 'Kilometer akhir tidak boleh lebih kecil dari kilometer awal (:min km).',
            'photos.required' => 'Minimal satu foto kondisi kendaraan saat pengembalian wajib diunggah.',
            'photos.min' => 'Minimal satu foto kondisi kendaraan saat pengembalian wajib diunggah.',
            'photos.*.mimes' => 'Foto harus berformat JPG, PNG, atau WEBP.',
            'photos.*.max' => 'Ukuran setiap foto maksimal 5 MB.',
            'damages.*.severity.required' => 'Tingkat kerusakan wajib dipilih.',
            'damages.*.description.required' => 'Deskripsi kerusakan wajib diisi.',
            'charges.*.type.required' => 'Jenis biaya wajib dipilih.',
            'charges.*.description.required' => 'Keterangan biaya wajib diisi.',
            'charges.*.amount.required' => 'Nominal biaya wajib diisi.',
            'charges.*.amount.gt' => 'Nominal biaya harus lebih dari 0.',
        ];
    }

    public function attributes(): array
    {
        return [
            'odometer_km' => 'kilometer akhir',
            'condition' => 'kondisi kendaraan',
            'fuel_level_percent' => 'level bahan bakar',
            'return_branch_id' => 'cabang pengembalian',
        ];
    }
}
