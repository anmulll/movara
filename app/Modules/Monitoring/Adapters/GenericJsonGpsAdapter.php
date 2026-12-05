<?php

namespace App\Modules\Monitoring\Adapters;

use App\Modules\Monitoring\Contracts\GpsPayloadAdapter;
use App\Modules\Monitoring\DTOs\NormalizedGpsPayload;
use App\Modules\Monitoring\Exceptions\MonitoringException;
use Carbon\CarbonImmutable;
use Throwable;

/**
 * Adapter standar JSON untuk payload perangkat/simulator sampai provider GPS final dipilih (OD-05).
 */
class GenericJsonGpsAdapter implements GpsPayloadAdapter
{
    public function providerCode(): string
    {
        return 'generic_json';
    }

    public function parse(array $rawPayload, bool $isSimulated = false): NormalizedGpsPayload
    {
        $providerCode = trim((string) ($rawPayload['provider_code'] ?? $this->providerCode()));
        $deviceUid = trim((string) ($rawPayload['device_uid'] ?? ''));

        if ($providerCode === '' || $deviceUid === '') {
            throw new MonitoringException('Payload GPS wajib menyertakan provider_code dan device_uid.');
        }

        if (! isset($rawPayload['latitude'], $rawPayload['longitude'])
            || ! is_numeric($rawPayload['latitude'])
            || ! is_numeric($rawPayload['longitude'])
        ) {
            throw new MonitoringException('Koordinat latitude dan longitude wajib berupa angka valid.');
        }

        $lat = (float) $rawPayload['latitude'];
        $lng = (float) $rawPayload['longitude'];

        if ($lat < -90 || $lat > 90 || $lng < -180 || $lng > 180) {
            throw new MonitoringException('Koordinat GPS berada di luar rentang geografis yang sah.');
        }

        $speed = null;
        if (isset($rawPayload['speed']) && $rawPayload['speed'] !== '') {
            if (! is_numeric($rawPayload['speed']) || (float) $rawPayload['speed'] < 0) {
                throw new MonitoringException('Nilai kecepatan GPS tidak valid.');
            }
            $speed = round((float) $rawPayload['speed'], 2);
        }

        $heading = null;
        if (isset($rawPayload['heading']) && $rawPayload['heading'] !== '') {
            if (! is_numeric($rawPayload['heading']) || (float) $rawPayload['heading'] < 0 || (float) $rawPayload['heading'] > 360) {
                throw new MonitoringException('Nilai heading GPS harus antara 0 dan 360 derajat.');
            }
            $heading = round((float) $rawPayload['heading'], 2);
        }

        if (empty($rawPayload['source_timestamp'])) {
            throw new MonitoringException('Payload GPS wajib menyertakan source_timestamp.');
        }

        try {
            $sourceTs = CarbonImmutable::parse((string) $rawPayload['source_timestamp'])->utc();
        } catch (Throwable) {
            throw new MonitoringException('Format source_timestamp GPS tidak valid.');
        }

        $canonical = [
            'provider_code' => $providerCode,
            'device_uid' => $deviceUid,
            'latitude' => round($lat, 7),
            'longitude' => round($lng, 7),
            'speed' => $speed,
            'heading' => $heading,
            'source_timestamp' => $sourceTs->toIso8601String(),
        ];

        $hash = hash('sha256', json_encode($canonical, JSON_THROW_ON_ERROR));

        return new NormalizedGpsPayload(
            providerCode: $providerCode,
            deviceUid: $deviceUid,
            latitude: round($lat, 7),
            longitude: round($lng, 7),
            speed: $speed,
            heading: $heading,
            sourceTimestamp: $sourceTs,
            isSimulated: $isSimulated || (bool) ($rawPayload['is_simulated'] ?? false),
            payloadHash: $hash,
        );
    }
}
