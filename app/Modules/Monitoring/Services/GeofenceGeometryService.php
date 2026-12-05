<?php

namespace App\Modules\Monitoring\Services;

use App\Modules\Monitoring\Exceptions\MonitoringException;

class GeofenceGeometryService
{
    public function validateGeoJson(array $geojson): array
    {
        $geometry = $this->unwrapGeometry($geojson);
        $type = $geometry['type'] ?? null;

        if ($type === 'Polygon') {
            $rings = $geometry['coordinates'] ?? null;
            if (! is_array($rings) || count($rings) === 0 || ! $this->isValidRing($rings[0])) {
                throw new MonitoringException('Geofence Polygon harus memiliki minimal 4 titik koordinat tertutup [lng, lat].');
            }

            return $geojson;
        }

        if ($type === 'MultiPolygon') {
            $polygons = $geometry['coordinates'] ?? null;
            if (! is_array($polygons) || count($polygons) === 0) {
                throw new MonitoringException('Geofence MultiPolygon tidak valid.');
            }
            foreach ($polygons as $poly) {
                if (! is_array($poly) || count($poly) === 0 || ! $this->isValidRing($poly[0])) {
                    throw new MonitoringException('Salah satu ring pada Geofence MultiPolygon tidak valid.');
                }
            }

            return $geojson;
        }

        if ($type === 'Point') {
            $coords = $geometry['coordinates'] ?? null;
            $radius = $geojson['properties']['radius_meters'] ?? ($geometry['radius_meters'] ?? null);
            if (! $this->isValidCoordPair($coords) || ! is_numeric($radius) || (float) $radius <= 0) {
                throw new MonitoringException('Geofence Point (lingkaran) wajib memiliki koordinat [lng, lat] dan properties.radius_meters > 0.');
            }

            return $geojson;
        }

        throw new MonitoringException('Tipe GeoJSON geofence yang didukung: Polygon, MultiPolygon, atau Point dengan radius_meters.');
    }

    public function containsPoint(array $geojson, float $latitude, float $longitude): bool
    {
        $geometry = $this->unwrapGeometry($geojson);
        $type = $geometry['type'] ?? null;

        if ($type === 'Polygon') {
            return $this->pointInPolygonRings($longitude, $latitude, $geometry['coordinates'] ?? []);
        }

        if ($type === 'MultiPolygon') {
            foreach ($geometry['coordinates'] ?? [] as $polygonRings) {
                if ($this->pointInPolygonRings($longitude, $latitude, $polygonRings)) {
                    return true;
                }
            }

            return false;
        }

        if ($type === 'Point') {
            $coords = $geometry['coordinates'] ?? [0, 0];
            $radius = (float) ($geojson['properties']['radius_meters'] ?? ($geometry['radius_meters'] ?? 0));
            if ($radius <= 0 || ! $this->isValidCoordPair($coords)) {
                return false;
            }

            return $this->haversineMeters($latitude, $longitude, (float) $coords[1], (float) $coords[0]) <= $radius;
        }

        return false;
    }

    private function unwrapGeometry(array $geojson): array
    {
        if (($geojson['type'] ?? null) === 'Feature' && is_array($geojson['geometry'] ?? null)) {
            return $geojson['geometry'];
        }

        return $geojson;
    }

    private function isValidRing(mixed $ring): bool
    {
        if (! is_array($ring) || count($ring) < 4) {
            return false;
        }

        foreach ($ring as $pair) {
            if (! $this->isValidCoordPair($pair)) {
                return false;
            }
        }

        return true;
    }

    private function isValidCoordPair(mixed $pair): bool
    {
        if (! is_array($pair) || count($pair) < 2) {
            return false;
        }

        if (! is_numeric($pair[0]) || ! is_numeric($pair[1])) {
            return false;
        }

        $lng = (float) $pair[0];
        $lat = (float) $pair[1];

        return $lng >= -180 && $lng <= 180 && $lat >= -90 && $lat <= 90;
    }

    /** Ray-casting point-in-polygon dengan dukungan hole rings. */
    private function pointInPolygonRings(float $x, float $y, array $rings): bool
    {
        if ($rings === [] || ! $this->pointInRing($x, $y, $rings[0])) {
            return false;
        }

        for ($i = 1, $len = count($rings); $i < $len; $i++) {
            if ($this->pointInRing($x, $y, $rings[$i])) {
                return false;
            }
        }

        return true;
    }

    private function pointInRing(float $x, float $y, array $ring): bool
    {
        $inside = false;
        $n = count($ring);
        if ($n < 3) {
            return false;
        }

        $j = $n - 1;
        for ($i = 0; $i < $n; $i++) {
            $xi = (float) $ring[$i][0];
            $yi = (float) $ring[$i][1];
            $xj = (float) $ring[$j][0];
            $yj = (float) $ring[$j][1];

            $intersect = (($yi > $y) !== ($yj > $y))
                && ($x < ($xj - $xi) * ($y - $yi) / (($yj - $yi) ?: 1e-12) + $xi);

            if ($intersect) {
                $inside = ! $inside;
            }
            $j = $i;
        }

        return $inside;
    }

    private function haversineMeters(float $lat1, float $lon1, float $lat2, float $lon2): float
    {
        $earthRadius = 6371000.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLon = deg2rad($lon2 - $lon1);

        $a = sin($dLat / 2) ** 2
            + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLon / 2) ** 2;

        return $earthRadius * 2 * atan2(sqrt($a), sqrt(1 - $a));
    }
}
