import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEffect, useRef } from 'react';

maplibregl.setWorkerUrl(maplibreWorkerUrl);

export interface MapSnapshot {
    device_id: number;
    vehicle_id: number;
    latitude: number | null;
    longitude: number | null;
    speed: number | null;
    source_timestamp: string | null;
    is_stale: boolean;
    is_simulated: boolean;
    freshness_status: 'actual' | 'stale' | 'no_data';
}

export interface MapGeofence {
    id: number;
    name: string;
    geometry_geojson: Record<string, unknown>;
    is_active: boolean;
}

export interface MapTripPoint {
    latitude: number;
    longitude: number;
    source_timestamp: string | null;
}

const FALLBACK_BLANK_STYLE: maplibregl.StyleSpecification = {
    version: 8,
    sources: {},
    layers: [
        {
            id: 'background',
            type: 'background',
            paint: { 'background-color': '#f1f5f9' },
        },
    ],
};

export function MonitoringMap({
    snapshots,
    geofences,
    tripHistory,
    mapStyleUrl,
}: {
    snapshots: MapSnapshot[];
    geofences: MapGeofence[];
    tripHistory: MapTripPoint[];
    mapStyleUrl: string;
}) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<maplibregl.Map | null>(null);
    const markersRef = useRef<maplibregl.Marker[]>([]);

    useEffect(() => {
        if (!containerRef.current) return;

        const firstWithLocation = snapshots.find((s) => s.latitude !== null && s.longitude !== null);
        const initialCenter: [number, number] = firstWithLocation
            ? [firstWithLocation.longitude as number, firstWithLocation.latitude as number]
            : [119.4327, -5.1477]; // Makassar fallback center

        const map = new maplibregl.Map({
            container: containerRef.current,
            style: mapStyleUrl ? mapStyleUrl : FALLBACK_BLANK_STYLE,
            center: initialCenter,
            zoom: 12,
        });

        map.addControl(new maplibregl.NavigationControl(), 'top-right');
        mapRef.current = map;

        const onLoad = () => {
            const polygonFeatures = geofences
                .filter((g) => g.is_active)
                .map((g) => ({
                    type: 'Feature' as const,
                    properties: { name: g.name },
                    geometry: (g.geometry_geojson.type === 'Feature'
                        ? g.geometry_geojson.geometry
                        : g.geometry_geojson) as unknown as GeoJSON.Geometry,
                }))
                .filter((f) => f.geometry && (f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon'));

            if (polygonFeatures.length > 0) {
                map.addSource('geofences-source', {
                    type: 'geojson',
                    data: {
                        type: 'FeatureCollection',
                        features: polygonFeatures,
                    },
                });
                map.addLayer({
                    id: 'geofences-fill',
                    type: 'fill',
                    source: 'geofences-source',
                    paint: {
                        'fill-color': '#2563eb',
                        'fill-opacity': 0.16,
                    },
                });
                map.addLayer({
                    id: 'geofences-outline',
                    type: 'line',
                    source: 'geofences-source',
                    paint: {
                        'line-color': '#1d4ed8',
                        'line-width': 2,
                    },
                });
            }

            if (tripHistory.length > 1) {
                map.addSource('trip-source', {
                    type: 'geojson',
                    data: {
                        type: 'Feature',
                        properties: {},
                        geometry: {
                            type: 'LineString',
                            coordinates: tripHistory.map((p) => [p.longitude, p.latitude]),
                        },
                    },
                });
                map.addLayer({
                    id: 'trip-line',
                    type: 'line',
                    source: 'trip-source',
                    paint: {
                        'line-color': '#0f766e',
                        'line-width': 3,
                    },
                });
            }
        };

        map.on('load', onLoad);

        markersRef.current.forEach((m) => m.remove());
        markersRef.current = [];

        snapshots
            .filter((s) => s.latitude !== null && s.longitude !== null)
            .forEach((s) => {
                const color = s.is_stale ? '#d97706' : s.is_simulated ? '#7c3aed' : '#16a34a';
                const statusTag = `${s.is_stale ? 'STALE' : 'AKTUAL'}${s.is_simulated ? ' (SIMULASI)' : ''}`;
                const popupHtml = `<div style="font-size:12px;">
                    <strong>Vehicle #${s.vehicle_id}</strong><br/>
                    Status: ${statusTag}<br/>
                    Koordinat: ${s.latitude}, ${s.longitude}<br/>
                    Kecepatan: ${s.speed ?? '-'} km/j<br/>
                    Waktu sumber: ${s.source_timestamp ?? '-'}
                </div>`;

                const marker = new maplibregl.Marker({ color })
                    .setLngLat([s.longitude as number, s.latitude as number])
                    .setPopup(new maplibregl.Popup({ offset: 18 }).setHTML(popupHtml))
                    .addTo(map);

                markersRef.current.push(marker);
            });

        return () => {
            markersRef.current.forEach((m) => m.remove());
            markersRef.current = [];
            map.remove();
            mapRef.current = null;
        };
    }, [snapshots, geofences, tripHistory, mapStyleUrl]);

    return (
        <div className="relative overflow-hidden rounded-lg border">
            {!mapStyleUrl && (
                <div className="bg-muted/90 text-muted-foreground border-b px-3 py-1.5 text-xs">
                    Map tile provider belum dikonfigurasi (OD-09 TBD). Menampilkan kanvas koordinat MapLibre GL JS dengan marker &amp; geofence.
                </div>
            )}
            <div ref={containerRef} className="h-[360px] w-full" />
        </div>
    );
}
