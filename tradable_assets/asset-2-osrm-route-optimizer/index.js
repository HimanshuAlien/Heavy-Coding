/**
 * ============================================================================
 * TURN-BY-TURN OSRM ROAD ROUTE OPTIMIZER & PROXIMITY RADAR MODULE
 * ============================================================================
 * Calculates real-world road navigation polylines, driving/walking distances,
 * durations, and 360° proximity radar candidate detection.
 */
class OSRMRouteOptimizer {
    constructor() {
        this.osrmBaseUrl = 'https://router.project-osrm.org/route/v1/driving';
    }

    calculateHaversineDistanceKm(lat1, lon1, lat2, lon2) {
        const R = 6371; // Earth radius in km
        const dLat = (lat2 - lat1) * (Math.PI / 180);
        const dLon = (lon2 - lon1) * (Math.PI / 180);
        const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * (Math.PI / 180)) *
            Math.cos(lat2 * (Math.PI / 180)) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return parseFloat((R * c).toFixed(3));
    }

    async calculateRoadRoute(origin, waypoints = []) {
        if (!origin || !origin.latitude || !origin.longitude) {
            throw new Error('Valid origin with latitude and longitude is required');
        }

        if (!waypoints.length) {
            return {
                distanceKm: 0,
                durationMinutes: 0,
                coordinates: [[origin.latitude, origin.longitude]]
            };
        }

        const fetch = (...args) => import('node-fetch').then(({ default: f }) => f(...args));

        const coordsArray = [
            `${origin.longitude},${origin.latitude}`,
            ...waypoints.map(w => `${w.longitude},${w.latitude}`)
        ];

        const url = `${this.osrmBaseUrl}/${coordsArray.join(';')}?overview=full&geometries=geojson`;

        try {
            const response = await fetch(url, { timeout: 6000 });
            if (!response.ok) {
                throw new Error(`OSRM API responded with status ${response.status}`);
            }

            const data = await response.json();
            if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
                const primaryRoute = data.routes[0];
                const distanceKm = (primaryRoute.distance / 1000).toFixed(2);
                const durationMinutes = Math.max(1, Math.round(primaryRoute.duration / 60));

                const coordinates = primaryRoute.geometry.coordinates.map(coord => [coord[1], coord[0]]);

                return {
                    distanceKm: parseFloat(distanceKm),
                    durationMinutes,
                    coordinates,
                    waypointsCount: coordinates.length
                };
            }
        } catch (err) {
            console.warn('[OSRM Warning] Falling back to straight-line interpolation:', err.message);
        }

        // Fallback interpolation
        const fallbackCoords = [[origin.latitude, origin.longitude]];
        let totalKm = 0;
        let prev = origin;

        for (const pt of waypoints) {
            totalKm += this.calculateHaversineDistanceKm(prev.latitude, prev.longitude, pt.latitude, pt.longitude);
            fallbackCoords.push([pt.latitude, pt.longitude]);
            prev = pt;
        }

        return {
            distanceKm: parseFloat(totalKm.toFixed(2)),
            durationMinutes: Math.max(1, Math.round((totalKm / 20) * 60)),
            coordinates: fallbackCoords,
            waypointsCount: fallbackCoords.length
        };
    }

    scanProximityRadar(currentLocation, candidateItems = [], radiusKm = 1.5) {
        return candidateItems
            .map(item => {
                const distKm = this.calculateHaversineDistanceKm(
                    currentLocation.latitude,
                    currentLocation.longitude,
                    item.latitude,
                    item.longitude
                );
                return { ...item, distanceKm: distKm, distanceMeters: Math.round(distKm * 1000) };
            })
            .filter(item => item.distanceKm <= radiusKm)
            .sort((a, b) => a.distanceKm - b.distanceKm);
    }
}

module.exports = new OSRMRouteOptimizer();
