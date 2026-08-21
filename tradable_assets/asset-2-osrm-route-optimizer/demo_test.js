const optimizer = require('./index');

async function runDemo() {
    console.log('--- TESTING OSRM TURN-BY-TURN ROUTE OPTIMIZER & RADAR ---');

    const driverGps = { latitude: 20.3537, longitude: 85.8170 };
    const stops = [
        { id: 'STOP-1', latitude: 20.3585, longitude: 85.8140 },
        { id: 'STOP-2', latitude: 20.3650, longitude: 85.8050 }
    ];

    console.log('[1] Calculating Road Route via OSRM...');
    const route = await optimizer.calculateRoadRoute(driverGps, stops);
    console.log(`✅ Road Route Calculated: ${route.distanceKm} km, ~${route.durationMinutes} mins (${route.waypointsCount} road coordinates)`);

    console.log('\n[2] Testing 360° Proximity Radar (Radius: 1.0 km)...');
    const nearby = optimizer.scanProximityRadar(driverGps, stops, 1.0);
    console.log(`✅ Found ${nearby.length} targets within 1.0 km radar radius:`, nearby.map(n => `${n.id} (${n.distanceMeters}m away)`));
}

runDemo();
