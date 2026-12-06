<?php

namespace App\Modules\Monitoring\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Branches\Models\Branch;
use App\Modules\Monitoring\Enums\GpsDeviceStatus;
use App\Modules\Monitoring\Exceptions\MonitoringException;
use App\Modules\Monitoring\Models\Geofence;
use App\Modules\Monitoring\Models\GeofenceEvent;
use App\Modules\Monitoring\Models\GpsDevice;
use App\Modules\Monitoring\Models\VehicleLocation;
use App\Modules\Monitoring\Services\GeofenceService;
use App\Modules\Monitoring\Services\GpsDeviceService;
use App\Modules\Monitoring\Services\GpsIngestionService;
use App\Modules\Monitoring\Services\VehicleTrackingQueryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class MonitoringController extends Controller
{
    public function index(Request $request, VehicleTrackingQueryService $tracking): Response
    {
        $user = $request->user();
        abort_unless($user->can('monitoring.view'), 403);

        $vehicleFilter = $request->filled('vehicle_id') ? (int) $request->input('vehicle_id') : null;

        $snapshots = $tracking->latestSnapshotsForUser($user, $vehicleFilter)->values();

        $geofences = Geofence::query()
            ->visibleTo($user)
            ->with('branch')
            ->orderByDesc('is_active')
            ->orderBy('name')
            ->get()
            ->map(fn (Geofence $gf) => [
                'id' => $gf->id,
                'branch_id' => $gf->branch_id,
                'branch_name' => $gf->branch?->name,
                'name' => $gf->name,
                'description' => $gf->description,
                'geometry_geojson' => $gf->geometry_geojson,
                'is_active' => $gf->is_active,
            ]);

        $events = GeofenceEvent::query()
            ->visibleTo($user)
            ->with(['geofence', 'branch'])
            ->when($vehicleFilter !== null, fn ($q) => $q->where('vehicle_id', $vehicleFilter))
            ->latest('detected_at')
            ->latest('id')
            ->limit(50)
            ->get()
            ->map(fn (GeofenceEvent $ev) => [
                'id' => $ev->id,
                'vehicle_id' => $ev->vehicle_id,
                'geofence_name' => $ev->geofence?->name,
                'branch_name' => $ev->branch?->name,
                'event_type' => $ev->event_type->value,
                'latitude' => $ev->latitude,
                'longitude' => $ev->longitude,
                'detected_at' => $ev->detected_at?->format('Y-m-d H:i:s'),
                'is_simulated' => $ev->is_simulated,
            ]);

        $tripHistory = $vehicleFilter !== null
            ? VehicleLocation::query()
                ->visibleTo($user)
                ->where('vehicle_id', $vehicleFilter)
                ->orderBy('source_timestamp')
                ->orderBy('id')
                ->limit(200)
                ->get()
                ->map(fn (VehicleLocation $loc) => [
                    'id' => $loc->id,
                    'latitude' => $loc->latitude,
                    'longitude' => $loc->longitude,
                    'speed' => $loc->speed,
                    'heading' => $loc->heading,
                    'source_timestamp' => $loc->source_timestamp?->format('Y-m-d H:i:s'),
                    'received_at' => $loc->received_at?->format('Y-m-d H:i:s'),
                    'is_simulated' => $loc->is_simulated,
                ])
            : collect();

        $accessibleBranchIds = $user->accessibleBranchIds();
        $branches = Branch::query()
            ->where('is_active', true)
            ->when($accessibleBranchIds !== null, fn ($q) => $q->whereIn('id', $accessibleBranchIds))
            ->orderBy('name')
            ->get(['id', 'code', 'name']);

        return Inertia::render('monitoring/index', [
            'snapshots' => $snapshots,
            'geofences' => $geofences,
            'events' => $events,
            'tripHistory' => $tripHistory,
            'branches' => $branches,
            'filters' => [
                'vehicle_id' => $vehicleFilter,
            ],
            'config' => [
                'staleMinutes' => (int) config('monitoring.stale_minutes', 15),
                'mapStyleUrl' => (string) config('monitoring.map_style_url', ''),
                'simulatorEnabled' => (bool) config('monitoring.simulator_enabled', false),
            ],
            'permissions' => [
                'canManageDevices' => $user->can('monitoring.manage-devices'),
                'canManageGeofences' => $user->can('monitoring.manage-geofences'),
                'canSimulate' => $user->can('monitoring.simulate') && (bool) config('monitoring.simulator_enabled', false),
            ],
        ]);
    }

    public function storeDevice(Request $request, GpsDeviceService $devices): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->can('monitoring.manage-devices'), 403);

        $data = $request->validate([
            'provider_code' => ['required', 'string', 'max:40'],
            'device_uid' => ['required', 'string', 'max:100'],
            'vehicle_id' => ['required', 'integer', 'min:1'],
            'branch_id' => ['required', 'integer', 'exists:branches,id'],
            'is_simulated' => ['boolean'],
        ]);

        abort_unless($user->canAccessBranch((int) $data['branch_id']), 403);

        try {
            $device = $devices->register($data, $user);
        } catch (MonitoringException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Perangkat GPS {$device->device_uid} berhasil dipetakan ke Vehicle #{$device->vehicle_id}.");
    }

    public function updateDeviceStatus(Request $request, GpsDevice $device, GpsDeviceService $devices): RedirectResponse
    {
        Gate::authorize('manageDevice', $device);

        $data = $request->validate([
            'status' => ['required', 'in:active,inactive,quarantined'],
        ]);

        $devices->updateStatus($device, GpsDeviceStatus::from($data['status']), $request->user());

        return back()->with('success', "Status perangkat {$device->device_uid} diperbarui menjadi {$data['status']}.");
    }

    public function storeGeofence(Request $request, GeofenceService $geofences): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->can('monitoring.manage-geofences'), 403);

        $data = $request->validate([
            'branch_id' => ['required', 'integer', 'exists:branches,id'],
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'geometry_geojson' => ['required'],
        ]);

        abort_unless($user->canAccessBranch((int) $data['branch_id']), 403);

        $geojson = is_string($data['geometry_geojson'])
            ? json_decode($data['geometry_geojson'], true)
            : $data['geometry_geojson'];

        if (! is_array($geojson)) {
            return back()->with('error', 'Format GeoJSON geofence tidak valid.');
        }

        try {
            $geofence = $geofences->create([
                'branch_id' => $data['branch_id'],
                'name' => $data['name'],
                'description' => $data['description'] ?? null,
                'geometry_geojson' => $geojson,
            ], $user);
        } catch (MonitoringException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Geofence {$geofence->name} berhasil dibuat.");
    }

    public function toggleGeofence(Request $request, Geofence $geofence, GeofenceService $geofences): RedirectResponse
    {
        Gate::authorize('manageGeofence', $geofence);

        $geofences->toggleActive($geofence, ! $geofence->is_active, $request->user());

        return back()->with('success', "Status geofence {$geofence->name} diperbarui.");
    }

    public function simulatePayload(Request $request, GpsIngestionService $ingestion): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->can('monitoring.simulate') && config('monitoring.simulator_enabled'), 403);

        $data = $request->validate([
            'provider_code' => ['required', 'string', 'max:40'],
            'device_uid' => ['required', 'string', 'max:100'],
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'speed' => ['nullable', 'numeric', 'min:0'],
            'source_timestamp' => ['nullable', 'date'],
        ]);

        $device = GpsDevice::query()
            ->where('provider_code', $data['provider_code'])
            ->where('device_uid', $data['device_uid'])
            ->first();

        if ($device !== null) {
            abort_unless($user->canAccessBranch($device->branch_id), 403);
        }

        try {
            $location = $ingestion->ingest([
                'provider_code' => $data['provider_code'],
                'device_uid' => $data['device_uid'],
                'latitude' => $data['latitude'],
                'longitude' => $data['longitude'],
                'speed' => $data['speed'] ?? null,
                'source_timestamp' => $data['source_timestamp'] ?? now()->toIso8601String(),
            ], isSimulated: true);
        } catch (MonitoringException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Simulasi lokasi Vehicle #{$location->vehicle_id} tersimpan (ditandai SIMULASI).");
    }

    public function ingestWebhook(Request $request, GpsIngestionService $ingestion): JsonResponse
    {
        $configuredToken = (string) config('monitoring.ingest_token', '');
        if ($configuredToken === '') {
            return response()->json(['message' => 'GPS ingest token belum dikonfigurasi.'], 503);
        }

        $providedToken = (string) $request->header('X-Gps-Ingest-Token', '');
        if (! hash_equals($configuredToken, $providedToken)) {
            return response()->json(['message' => 'Unauthorized GPS ingest token.'], 401);
        }

        try {
            $location = $ingestion->ingest($request->all(), isSimulated: false);
        } catch (MonitoringException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'status' => 'accepted',
            'location_id' => $location->id,
            'vehicle_id' => $location->vehicle_id,
            'source_timestamp' => $location->source_timestamp?->toIso8601String(),
            'received_at' => $location->received_at?->toIso8601String(),
        ], 201);
    }
}
