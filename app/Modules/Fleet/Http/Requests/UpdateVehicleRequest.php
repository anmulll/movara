<?php

namespace App\Modules\Fleet\Http\Requests;

use Illuminate\Validation\Rule;

/**
 * Edit data kendaraan. Status TIDAK bisa diubah di sini (pakai ChangeVehicleStatusRequest),
 * dan kilometer tidak boleh turun (koreksi odometer butuh proses persetujuan, masih OPEN).
 */
class UpdateVehicleRequest extends StoreVehicleRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('vehicle'));
    }

    public function rules(): array
    {
        $vehicle = $this->route('vehicle');
        $rules = parent::rules();

        $rules['vehicle_code'] = ['required', 'string', 'max:30', Rule::unique('vehicles', 'vehicle_code')->ignore($vehicle->id)];
        $rules['plate_number'] = ['required', 'string', 'max:15', 'regex:/^[A-Z]{1,2}[0-9]{1,4}[A-Z]{0,3}$/', Rule::unique('vehicles', 'plate_number')->ignore($vehicle->id)];
        // Kategori lama yang sudah dinonaktifkan tetap boleh dipertahankan.
        $rules['vehicle_category_id'] = ['required', 'integer', Rule::exists('vehicle_categories', 'id')];
        $rules['odometer_km'] = ['sometimes', 'integer', 'min:'.$vehicle->odometer_km, 'max:9999999'];
        $rules['next_maintenance_date'] = ['nullable', 'date'];

        return $rules;
    }

    public function messages(): array
    {
        return [
            ...parent::messages(),
            'odometer_km.min' => 'Kilometer tidak boleh lebih kecil dari kilometer saat ini (:min km).',
        ];
    }
}
