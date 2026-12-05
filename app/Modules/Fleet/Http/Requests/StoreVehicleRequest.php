<?php

namespace App\Modules\Fleet\Http\Requests;

use App\Modules\Fleet\Enums\VehicleCondition;
use App\Modules\Fleet\Models\Vehicle;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreVehicleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', Vehicle::class);
    }

    /** Samakan format SEBELUM validasi unique: "dd 1234 ab" -> "DD1234AB". */
    protected function prepareForValidation(): void
    {
        if ($this->filled('plate_number')) {
            $this->merge(['plate_number' => strtoupper(preg_replace('/\s+/', '', (string) $this->input('plate_number')))]);
        }

        if ($this->filled('vehicle_code')) {
            $this->merge(['vehicle_code' => strtoupper(trim((string) $this->input('vehicle_code')))]);
        }
    }

    public function rules(): array
    {
        return [
            'vehicle_code' => ['required', 'string', 'max:30', Rule::unique('vehicles', 'vehicle_code')],
            // Format plat Indonesia: 1-2 huruf wilayah, 1-4 angka, 0-3 huruf akhir. Mis. DD1234AB.
            'plate_number' => ['required', 'string', 'max:15', 'regex:/^[A-Z]{1,2}[0-9]{1,4}[A-Z]{0,3}$/', Rule::unique('vehicles', 'plate_number')],
            'vehicle_category_id' => ['required', 'integer', Rule::exists('vehicle_categories', 'id')->where('is_active', true)],
            'branch_id' => [
                'required', 'integer', Rule::exists('branches', 'id'),
                // User hanya boleh menambah kendaraan ke cabang yang dapat ia akses.
                function (string $attribute, mixed $value, \Closure $fail) {
                    if (! $this->user()->canAccessBranch((int) $value)) {
                        $fail('Anda tidak memiliki akses ke cabang ini.');
                    }
                },
            ],
            'brand' => ['required', 'string', 'max:50'],
            'model' => ['required', 'string', 'max:50'],
            'year' => ['required', 'integer', 'min:1990', 'max:'.(now()->year + 1)],
            'type' => ['required', 'string', 'max:30'],
            'transmission' => ['nullable', Rule::in(['manual', 'automatic'])],
            'seat_capacity' => ['nullable', 'integer', 'min:1', 'max:60'],
            'color' => ['nullable', 'string', 'max:30'],
            'daily_rate' => ['nullable', 'numeric', 'gt:0', 'max:999999999999'],
            'condition' => ['sometimes', Rule::enum(VehicleCondition::class)],
            'odometer_km' => ['sometimes', 'integer', 'min:0', 'max:9999999'],
            'current_location' => ['nullable', 'string', 'max:255'],
            'next_maintenance_date' => ['nullable', 'date', 'after_or_equal:today'],
            'next_maintenance_km' => ['nullable', 'integer', 'min:0'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public function messages(): array
    {
        return [
            'plate_number.regex' => 'Format nomor polisi tidak valid. Contoh: DD 1234 AB.',
            'plate_number.unique' => 'Nomor polisi sudah terdaftar.',
            'vehicle_code.unique' => 'Kode kendaraan sudah dipakai.',
            'year.min' => 'Tahun kendaraan minimal 1990.',
            'year.max' => 'Tahun kendaraan tidak boleh melebihi :max.',
            'daily_rate.gt' => 'Harga sewa harus lebih dari 0.',
        ];
    }

    public function attributes(): array
    {
        return [
            'vehicle_code' => 'kode kendaraan',
            'plate_number' => 'nomor polisi',
            'vehicle_category_id' => 'kategori',
            'branch_id' => 'cabang',
            'brand' => 'merek',
            'year' => 'tahun',
            'type' => 'jenis',
            'daily_rate' => 'harga sewa',
            'odometer_km' => 'kilometer',
            'condition' => 'kondisi',
        ];
    }
}
