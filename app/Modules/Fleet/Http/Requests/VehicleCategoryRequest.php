<?php

namespace App\Modules\Fleet\Http\Requests;

use App\Modules\Fleet\Models\VehicleCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Dipakai untuk tambah & edit kategori. */
class VehicleCategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        $category = $this->route('category');

        return $category
            ? $this->user()->can('update', $category)
            : $this->user()->can('create', VehicleCategory::class);
    }

    protected function prepareForValidation(): void
    {
        if ($this->filled('code')) {
            $this->merge(['code' => strtoupper(trim((string) $this->input('code')))]);
        }
    }

    public function rules(): array
    {
        return [
            'code' => ['required', 'string', 'max:20', 'alpha_dash', Rule::unique('vehicle_categories', 'code')->ignore($this->route('category')?->id)],
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:1000'],
            'base_daily_rate' => ['required', 'numeric', 'gt:0', 'max:999999999999'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'code.unique' => 'Kode kategori sudah dipakai.',
            'base_daily_rate.gt' => 'Harga dasar harus lebih dari 0.',
        ];
    }
}
