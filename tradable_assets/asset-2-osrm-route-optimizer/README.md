# 🚗 Turn-by-Turn OSRM Road Route Optimizer & 360° Proximity Dispatch Radar

A high-performance GPS road routing and dynamic proximity radar microservice for logistics, delivery, cleaner tracking, and smart municipal dispatch.

---

## 🌟 Key Features
* **Real Road Network Coordinates**: Generates actual road waypoints using OSRM, ready to be rendered onto Leaflet/Mapbox `L.polyline`.
* **Zero Cost / No Paid API Keys**: Uses high-speed OpenStreetMap public routing servers.
* **360° Proximity Radar**: Scans all unassigned tasks or stops within a configurable radius (e.g. 1.5 km) and ranks by closest road distance.
* **Automatic Fallback**: Graceful Haversine great-circle fallback if offline.

---

## 🚀 Quick Integration

### 1. Installation
```bash
npm install node-fetch
```

### 2. Usage Example
```javascript
const optimizer = require('./index');

// 1. Calculate turn-by-turn road route
const route = await optimizer.calculateRoadRoute(
    { latitude: 20.3537, longitude: 85.8170 },
    [{ latitude: 20.3585, longitude: 85.8140 }]
);

console.log(route.distanceKm, route.durationMinutes, route.coordinates);

// 2. Scan nearby stops on the way
const nearbyStops = optimizer.scanProximityRadar(
    { latitude: 20.3537, longitude: 85.8170 },
    allUnassignedBins,
    1.5 // 1.5 km radius
);
```

---

## 🧪 Run Demo Test
```bash
npm test
```
