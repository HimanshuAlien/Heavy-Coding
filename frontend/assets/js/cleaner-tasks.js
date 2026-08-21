/**
 * ==========================================================================
 * PAGE C1 & C2 — CLEANER CONSOLE: LIVE GPS TRAIL, RADAR & AUTO ON-THE-WAY PICKUP
 * ==========================================================================
 * Highlights:
 * 1. Live Moving Vehicle & GPS Breadcrumb Trail on OSRM Roads
 * 2. 360° Proximity Radar Scanner (Detects nearby unassigned/critical bins)
 * 3. 1-Click Auto-Claim without waiting for Admin (+50 Green Points)
 * 4. Arrival Detection (<50m) with Instant Collection Action
 * ==========================================================================
 */

let cleanerMap = null;
let routeMarkers = {};
let cleanerTasks = [];
let roadCoordinates = [];
let routePolyline = null;
let routeCasingPolyline = null;
let liveTrailPolyline = null;
let truckMarker = null;
let radarCircle = null;

// Simulation State
let isSimulating = false;
let simIndex = 0;
let simTimer = null;
let simSpeed = 1; // 1x, 2x, 4x
let cleanerCurrentPos = { lat: 20.3510, lng: 85.8140 };

let cleanerStats = {
    greenPoints: 400,
    collectionsCount: 12,
    emergencyCollectionsCount: 3,
    predictedOverflowsPreventedCount: 2
};

// Central Collection Depot (KIIT Smart City Depot)
const DEPOT_LOCATION = {
    lat: 20.3510,
    lng: 85.8140,
    name: 'Central Waste Collection Depot'
};

document.addEventListener('DOMContentLoaded', () => {
    initCleanerMap();
    loadCleanerStats();
    loadCleanerTasks();
    initSimControls();
    startPeriodicRadarScan();
});

/**
 * 1. Initialize Leaflet Map
 */
function initCleanerMap() {
    const mapEl = document.getElementById('cleaner-map');
    if (!mapEl) return;

    cleanerMap = L.map('cleaner-map').setView([DEPOT_LOCATION.lat, DEPOT_LOCATION.lng], 14);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
        maxZoom: 19
    }).addTo(cleanerMap);

    // Depot Marker
    const depotIcon = L.divIcon({
        className: 'depot-marker',
        html: `
            <div style="
                background-color: #0f172a;
                color: #ffffff;
                font-weight: 800;
                font-size: 11px;
                padding: 4px 8px;
                border-radius: 6px;
                border: 2px solid #38bdf8;
                display: flex;
                align-items: center;
                gap: 5px;
                box-shadow: 0 4px 10px rgba(0,0,0,0.3);
            ">
                <span style="width: 8px; height: 8px; background-color: #38bdf8; border-radius: 50%;"></span>
                <span>DEPOT</span>
            </div>
        `,
        iconSize: [85, 28],
        iconAnchor: [42, 14]
    });

    L.marker([DEPOT_LOCATION.lat, DEPOT_LOCATION.lng], { icon: depotIcon })
        .addTo(cleanerMap)
        .bindPopup('<strong>Central Waste Collection Depot</strong><br>Start & End Point');

    // Create Initial Truck Marker & Radar
    createTruckMarker(DEPOT_LOCATION.lat, DEPOT_LOCATION.lng);
}

function createTruckMarker(lat, lng) {
    const truckIcon = L.divIcon({
        className: 'cleaner-truck-marker',
        html: `
            <div style="
                background-color: #059669;
                color: #ffffff;
                font-weight: 900;
                font-size: 11px;
                padding: 4px 10px;
                border-radius: 20px;
                border: 2.5px solid #ffffff;
                display: flex;
                align-items: center;
                gap: 5px;
                box-shadow: 0 4px 14px rgba(5, 150, 105, 0.6);
                animation: pulse-truck 1.5s infinite;
            ">
                <span>🚚</span>
                <span>TRUCK (Rahul)</span>
            </div>
        `,
        iconSize: [120, 30],
        iconAnchor: [60, 15]
    });

    truckMarker = L.marker([lat, lng], { icon: truckIcon, zIndexOffset: 1000 }).addTo(cleanerMap);

    // Dynamic Radar Pulse Circle
    radarCircle = L.circle([lat, lng], {
        radius: 850,
        color: '#059669',
        fillColor: '#34d399',
        fillOpacity: 0.12,
        weight: 1.5,
        dashArray: '4, 6'
    }).addTo(cleanerMap);
}

/**
 * 2. Load Cleaner Stats & Green Points
 */
async function loadCleanerStats() {
    const user = window.api.getUser();
    if (!user) return;

    try {
        const res = await window.api.get(`/auth/cleaner/stats/${encodeURIComponent(user.email || 'cleaner@gmail.com')}`);
        if (res && res.data) {
            cleanerStats = res.data;
            renderCleanerStats(cleanerStats);
        }
    } catch (err) {
        console.error('Failed to load cleaner stats:', err);
    }
}

function renderCleanerStats(stats) {
    const pointsEl = document.getElementById('cleaner-green-points');
    const emergencyEl = document.getElementById('cleaner-emergencies-count');
    const preventedEl = document.getElementById('cleaner-prevented-count');

    if (pointsEl) pointsEl.textContent = stats.greenPoints || 400;
    if (emergencyEl) emergencyEl.textContent = stats.emergencyCollectionsCount || 3;
    if (preventedEl) preventedEl.textContent = stats.predictedOverflowsPreventedCount || 2;
}

/**
 * 3. Load Cleaner Tasks & Fetch Road Geometry
 */
async function loadCleanerTasks() {
    const user = window.api.getUser();
    if (!user) {
        window.location.href = '/pages/login.html';
        return;
    }

    const nameEl = document.getElementById('cleaner-name-display');
    if (nameEl) nameEl.textContent = user.name || 'Rahul Sharma (Lead Cleaner)';

    try {
        const cleanerEmail = user.email || 'cleaner@gmail.com';
        const res = await window.api.get(`/bins/priority-queue?cleanerEmail=${encodeURIComponent(cleanerEmail)}`);
        if (res && res.data) {
            cleanerTasks = res.data;
            renderTasksList(cleanerTasks);
            await renderRouteOnMap(cleanerTasks);
            updateCleanerMetrics(cleanerTasks);
        }
    } catch (err) {
        console.error('Failed to load cleaner tasks:', err);
    }
}

/**
 * 4. Render Cleaner Task Cards
 */
function renderTasksList(tasks) {
    const listContainer = document.getElementById('cleaner-tasks-list');
    if (!listContainer) return;

    if (!tasks.length) {
        listContainer.innerHTML = `
            <div class="card card-dark-border" style="text-align: center; padding: 2.5rem 1.25rem;">
                <div style="font-size: 1.2rem; font-weight: 800; color: #0f172a; margin-bottom: 0.35rem;">No Active Route Tasks</div>
                <p style="font-size: 0.9rem; color: var(--text-secondary); margin-bottom: 1.25rem;">
                    Start the live GPS drive or use the Radar to automatically claim nearby bins without waiting for admin!
                </p>
                <div style="display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap;">
                    <button class="btn btn-primary btn-sm" onclick="scanNearbyRadarNow()" style="font-weight: 800; background-color: #059669; border-color: #059669;">
                        📡 Scan Nearby Bins Now
                    </button>
                    <button class="btn btn-secondary btn-sm" onclick="simulateNearbyEmergency()" style="border: 1.5px solid #0f172a; font-weight: 800;">
                        ⚡ Test Emergency Alert
                    </button>
                </div>
            </div>
        `;
        return;
    }

    listContainer.innerHTML = tasks.map((task, index) => {
        const isCompleted = task.status === 'Collected';
        const isInProgress = task.status === 'In Progress';
        const isAutoClaimed = task.assignedCleaner && task.assignedCleaner.autoClaimed;

        let fillBoxClass = 'box-success';
        if (task.fillPercentage >= 80) fillBoxClass = 'box-danger';
        else if (task.fillPercentage >= 50) fillBoxClass = 'box-warning';

        let condBoxClass = 'box-success';
        if (task.wasteCondition === 'Critical') condBoxClass = 'box-danger';
        else if (task.wasteCondition === 'Needs Collection') condBoxClass = 'box-warning';

        const overflowBoxClass = task.overflowDetected === 'Yes' ? 'box-danger' : 'info-box';

        return `
            <div class="card" style="margin-bottom: 1.1rem; border: 2px solid #0f172a; padding: 1.15rem; ${isCompleted ? 'opacity: 0.65; background-color: #f8fafc;' : ''}">
                
                <!-- Stop Header -->
                <div class="flex-between" style="border-bottom: 1.5px solid var(--border); padding-bottom: 0.5rem; margin-bottom: 0.75rem;">
                    <div style="display: flex; align-items: center; gap: 0.5rem;">
                        <span style="background-color: #0f172a; color: #ffffff; font-weight: 800; font-size: 0.75rem; padding: 0.2rem 0.6rem; border-radius: 4px;">
                            STOP ${index + 1}
                        </span>
                        <h3 style="font-size: 1.25rem; margin: 0; color: #0f172a;">${task.binId}</h3>
                        ${isAutoClaimed ? '<span class="badge badge-success" style="font-size: 0.7rem;">⚡ AUTO-CLAIMED</span>' : ''}
                    </div>
                    <div>
                        <span class="badge ${isCompleted ? 'badge-success' : (isInProgress ? 'badge-user' : 'badge-warning')}" style="font-size: 0.8rem;">
                            ${task.status}
                        </span>
                    </div>
                </div>

                <!-- Structured Colored Detail Boxes Grid -->
                <div class="detail-box-grid" style="grid-template-columns: repeat(auto-fit, minmax(105px, 1fr));">
                    <div class="info-box box-dark">
                        <span class="info-box-label">Waste Type</span>
                        <span class="info-box-value">${task.wasteType}</span>
                    </div>
                    <div class="info-box ${fillBoxClass}">
                        <span class="info-box-label">Fill Level</span>
                        <span class="info-box-value">${task.fillPercentage}%</span>
                    </div>
                    <div class="info-box ${condBoxClass}">
                        <span class="info-box-label">Condition</span>
                        <span class="info-box-value">${task.wasteCondition}</span>
                    </div>
                    <div class="info-box ${overflowBoxClass}">
                        <span class="info-box-label">Overflow</span>
                        <span class="info-box-value">${task.overflowDetected}</span>
                    </div>
                </div>

                <!-- Location Address Box -->
                <div class="info-box" style="background-color: var(--bg-surface-raised); border: 1px solid var(--border); margin-bottom: 0.85rem;">
                    <span class="info-box-label">Collection Location</span>
                    <span style="font-weight: 700; font-size: 0.9rem; color: #0f172a;">
                        ${task.location.address || 'Smart City Zone'}
                    </span>
                </div>

                <!-- Actions -->
                <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                    ${!isCompleted && !isInProgress ? `
                        <button class="btn btn-primary btn-sm" onclick="updateTaskStatus('${task.binId}', 'In Progress')" style="font-weight: 800; padding: 0.45rem 0.9rem;">
                            Start Collection
                        </button>
                    ` : ''}

                    ${isInProgress ? `
                        <button class="btn btn-primary btn-sm" onclick="updateTaskStatus('${task.binId}', 'Collected')" style="background-color: #059669; border-color: #059669; font-weight: 800; padding: 0.45rem 0.9rem;">
                            Mark as Collected (+20 pts)
                        </button>
                    ` : ''}

                    ${isCompleted ? `
                        <div style="font-size: 0.85rem; color: var(--success); font-weight: 800; display: inline-flex; align-items: center; gap: 4px; padding: 0.35rem 0;">
                            ✓ Completed (+20 pts)
                        </div>
                    ` : ''}

                    <button class="btn btn-secondary btn-sm" onclick="focusRouteStop('${task.binId}')" style="font-weight: 700; padding: 0.45rem 0.9rem;">
                        View on Map
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

/**
 * 5. Render Road-Following Route on Leaflet Map
 */
async function renderRouteOnMap(tasks) {
    if (!cleanerMap) return;

    Object.values(routeMarkers).forEach(m => cleanerMap.removeLayer(m));
    routeMarkers = {};
    if (routePolyline) cleanerMap.removeLayer(routePolyline);
    if (routeCasingPolyline) cleanerMap.removeLayer(routeCasingPolyline);
    if (liveTrailPolyline) cleanerMap.removeLayer(liveTrailPolyline);

    if (!tasks || !tasks.length) {
        const distEl = document.getElementById('route-distance');
        const timeEl = document.getElementById('route-time');
        const stopsEl = document.getElementById('route-stops');
        if (distEl) distEl.textContent = '0.0 km';
        if (timeEl) timeEl.textContent = '~0 min';
        if (stopsEl) stopsEl.textContent = '0 Stops';
        return;
    }

    // 1. Add markers for each stop
    tasks.forEach((task, index) => {
        const stopNum = index + 1;
        const isCompleted = task.status === 'Collected';
        const isCritical = task.priorityLevel === 'Critical';
        let pinBg = '#059669';
        if (task.priorityLevel === 'High') pinBg = '#d97706';
        else if (isCritical) pinBg = '#dc2626';
        if (isCompleted) pinBg = '#64748b';

        const customIcon = L.divIcon({
            className: 'route-stop-marker',
            html: `
                <div style="
                    background-color: #0f172a;
                    color: #ffffff;
                    font-weight: 800;
                    font-size: 11px;
                    padding: 4px 8px;
                    border-radius: 6px;
                    border: 2px solid ${pinBg};
                    display: flex;
                    align-items: center;
                    gap: 5px;
                    box-shadow: 0 4px 10px rgba(0,0,0,0.3);
                    ${isCritical ? 'animation: pulse-danger 1.8s infinite;' : ''}
                ">
                    <span style="background-color: ${pinBg}; color: #ffffff; width: 18px; height: 18px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 800;">${stopNum}</span>
                    <span>${task.binId}</span>
                    ${isCritical ? '<span class="alarm-icon" style="font-size: 11px;">🚨</span>' : ''}
                </div>
            `,
            iconSize: [85, 28],
            iconAnchor: [42, 14]
        });

        const marker = L.marker([task.location.latitude, task.location.longitude], { icon: customIcon }).addTo(cleanerMap);

        const defaultThumbnail = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="150" viewBox="0 0 300 150"><rect width="300" height="150" fill="#0f172a"/><text x="150" y="80" fill="#fff" font-size="14" font-weight="bold" text-anchor="middle" font-family="sans-serif">SMART BIN ${task.binId}</text></svg>`;
        const imgSrc = task.imageUrl || ('data:image/svg+xml;base64,' + btoa(defaultThumbnail));

        const popupContent = `
            <div style="min-width: 240px; font-family: 'Inter', sans-serif; font-size: 0.85rem; color: #0f172a; padding: 4px;">
                <div style="margin-bottom: 8px; border-radius: 6px; overflow: hidden; border: 1.5px solid #0f172a;">
                    <img src="${imgSrc}" alt="Bin ${task.binId}" style="width: 100%; height: 100px; object-fit: cover; display: block;">
                </div>
                <div style="border-bottom: 1.5px solid #e2e8f0; padding-bottom: 4px; margin-bottom: 6px;">
                    <strong style="font-size: 1.1rem; color: #0f172a;">Stop #${stopNum}: Bin ${task.binId}</strong>
                    <div style="font-size: 0.75rem; color: ${pinBg}; font-weight: 800; text-transform: uppercase;">
                        ${isCritical ? '🚨 ' : ''}Priority: ${task.priorityLevel}
                    </div>
                </div>
                <div style="margin-bottom: 4px;">Waste: <strong>${task.wasteType}</strong> (${task.fillPercentage}%)</div>
                <div style="margin-bottom: 6px;">Condition: <strong style="color: ${pinBg};">${task.wasteCondition}</strong></div>
                <div>
                    ${task.status !== 'Collected' ? `
                        <button onclick="updateTaskStatus('${task.binId}', 'Collected')" style="width: 100%; background: #059669; color: #fff; border: none; padding: 7px 12px; border-radius: 6px; font-weight: 800; cursor: pointer;">
                            Mark as Collected (+20 pts)
                        </button>
                    ` : '<span style="color: #166534; font-weight: 800; font-size: 0.85rem;">✓ Collection Completed</span>'}
                </div>
            </div>
        `;

        marker.bindPopup(popupContent);
        routeMarkers[task.binId] = marker;
    });

    // 2. Fetch True Road Route from OSRM Engine
    try {
        const payload = {
            startLocation: { latitude: DEPOT_LOCATION.lat, longitude: DEPOT_LOCATION.lng },
            waypoints: tasks
        };

        const routeRes = await window.api.post('/routes/calculate', payload);

        if (routeRes && routeRes.data && routeRes.data.coordinates && routeRes.data.coordinates.length > 0) {
            roadCoordinates = routeRes.data.coordinates;

            routeCasingPolyline = L.polyline(roadCoordinates, {
                color: '#0f172a',
                weight: 7,
                opacity: 0.85,
                lineCap: 'round',
                lineJoin: 'round'
            }).addTo(cleanerMap);

            routePolyline = L.polyline(roadCoordinates, {
                color: '#059669',
                weight: 4,
                opacity: 1,
                lineCap: 'round',
                lineJoin: 'round'
            }).addTo(cleanerMap);

            liveTrailPolyline = L.polyline([], {
                color: '#38bdf8',
                weight: 5,
                opacity: 0.9,
                lineCap: 'round',
                lineJoin: 'round'
            }).addTo(cleanerMap);

            const bounds = L.latLngBounds(roadCoordinates);
            cleanerMap.fitBounds(bounds, { padding: [40, 40] });

            const distEl = document.getElementById('route-distance');
            const timeEl = document.getElementById('route-time');
            const stopsEl = document.getElementById('route-stops');

            if (distEl) distEl.textContent = `${routeRes.data.distanceKm} km`;
            if (timeEl) timeEl.textContent = `~${routeRes.data.durationMin} min`;
            if (stopsEl) stopsEl.textContent = `${tasks.length} Stops`;
        }
    } catch (err) {
        console.warn('Road routing calculation error:', err);
    }
}

/**
 * 6. LIVE GPS TRAIL SIMULATION & MOVEMENT ENGINE
 */
function initSimControls() {
    const playBtn = document.getElementById('btn-sim-play');
    const resetBtn = document.getElementById('btn-sim-reset');
    const speedSelect = document.getElementById('sim-speed-select');

    if (playBtn) {
        playBtn.addEventListener('click', toggleSimulation);
    }
    if (resetBtn) {
        resetBtn.addEventListener('click', resetSimulation);
    }
    if (speedSelect) {
        speedSelect.addEventListener('change', (e) => {
            simSpeed = parseFloat(e.target.value) || 1;
            if (isSimulating) {
                stopSimTimer();
                startSimTimer();
            }
        });
    }
}

async function toggleSimulation() {
    const playBtn = document.getElementById('btn-sim-play');

    // If no road coordinates exist yet, generate default campus patrol route from Depot
    if (!roadCoordinates || roadCoordinates.length === 0) {
        updateDriveStatus('🛰️ Initializing Campus Patrol...', '#059669');
        try {
            const defaultPatrolWaypoints = [
                { location: { latitude: 20.3537, longitude: 85.8170 } }, // Campus 3
                { location: { latitude: 20.3560, longitude: 85.8190 } }, // Central Hostel
                { location: { latitude: 20.3570, longitude: 85.8155 } }, // Engineering Block
                { location: { latitude: 20.3510, longitude: 85.8140 } }  // Back to Depot
            ];
            const routeRes = await window.api.post('/routes/calculate', {
                startLocation: { latitude: DEPOT_LOCATION.lat, longitude: DEPOT_LOCATION.lng },
                waypoints: defaultPatrolWaypoints
            });
            if (routeRes && routeRes.data && routeRes.data.coordinates) {
                roadCoordinates = routeRes.data.coordinates;
                if (cleanerMap) {
                    if (routePolyline) cleanerMap.removeLayer(routePolyline);
                    if (routeCasingPolyline) cleanerMap.removeLayer(routeCasingPolyline);

                    routeCasingPolyline = L.polyline(roadCoordinates, { color: '#0f172a', weight: 7, opacity: 0.7 }).addTo(cleanerMap);
                    routePolyline = L.polyline(roadCoordinates, { color: '#059669', weight: 4, opacity: 0.95 }).addTo(cleanerMap);
                    liveTrailPolyline = L.polyline([], { color: '#38bdf8', weight: 5, opacity: 0.9 }).addTo(cleanerMap);
                }
            }
        } catch (err) {
            console.warn('Patrol route generation error:', err);
        }
    }

    if (isSimulating) {
        isSimulating = false;
        stopSimTimer();
        if (playBtn) {
            playBtn.innerHTML = '▶ Resume Live Drive';
            playBtn.style.backgroundColor = '#059669';
        }
        updateDriveStatus('⏸ Drive Paused', '#64748b');
    } else {
        isSimulating = true;
        // Fire radar scan immediately on start!
        scanNearbyRadar(cleanerCurrentPos);
        startSimTimer();
        if (playBtn) {
            playBtn.innerHTML = '⏸ Pause Drive';
            playBtn.style.backgroundColor = '#d97706';
        }
        updateDriveStatus('🟢 Active GPS Drive (28 km/h) • Scanning Radar...', '#059669');
    }
}

function startSimTimer() {
    const intervalMs = Math.max(120, Math.floor(600 / simSpeed));
    simTimer = setInterval(stepSimulation, intervalMs);
}

function stopSimTimer() {
    if (simTimer) {
        clearInterval(simTimer);
        simTimer = null;
    }
}

function resetSimulation() {
    isSimulating = false;
    stopSimTimer();
    simIndex = 0;

    const playBtn = document.getElementById('btn-sim-play');
    if (playBtn) {
        playBtn.innerHTML = '▶ Start Live GPS Drive';
        playBtn.style.backgroundColor = '#059669';
    }

    if (roadCoordinates && roadCoordinates.length > 0) {
        cleanerCurrentPos = { lat: roadCoordinates[0][0], lng: roadCoordinates[0][1] };
    } else {
        cleanerCurrentPos = { lat: DEPOT_LOCATION.lat, lng: DEPOT_LOCATION.lng };
    }

    if (truckMarker) truckMarker.setLatLng([cleanerCurrentPos.lat, cleanerCurrentPos.lng]);
    if (radarCircle) radarCircle.setLatLng([cleanerCurrentPos.lat, cleanerCurrentPos.lng]);
    if (liveTrailPolyline) liveTrailPolyline.setLatLngs([]);

    updateDriveStatus('⚪ Idle at Depot', '#475569');
}

function stepSimulation() {
    if (!roadCoordinates || simIndex >= roadCoordinates.length) {
        // Completed route
        isSimulating = false;
        stopSimTimer();
        const playBtn = document.getElementById('btn-sim-play');
        if (playBtn) playBtn.innerHTML = '▶ Restart Route';
        updateDriveStatus('🏁 Route Completed (+50 Bonus Pts)', '#059669');
        return;
    }

    const currentCoord = roadCoordinates[simIndex];
    cleanerCurrentPos = { lat: currentCoord[0], lng: currentCoord[1] };

    // Move Truck Marker & Radar
    if (truckMarker) truckMarker.setLatLng(currentCoord);
    if (radarCircle) radarCircle.setLatLng(currentCoord);

    // Append to live trailing polyline
    if (liveTrailPolyline) {
        const trailCoords = roadCoordinates.slice(0, simIndex + 1);
        liveTrailPolyline.setLatLngs(trailCoords);
    }

    // Check 1: Arrival at Stop (<50m)
    checkArrivalAtNearbyStop(cleanerCurrentPos);

    // Check 2: Live Radar Scan for unassigned on-the-way bins
    if (simIndex % 4 === 0) {
        scanNearbyRadar(cleanerCurrentPos);
    }

    simIndex++;
}

function updateDriveStatus(text, color) {
    const el = document.getElementById('sim-status-badge');
    if (el) {
        el.textContent = text;
        el.style.color = color;
    }
}

/**
 * 7. ARRIVAL DETECTION & INSTANT ONE-CLICK COLLECTION (<50m)
 */
function checkArrivalAtNearbyStop(pos) {
    cleanerTasks.forEach(task => {
        if (task.status === 'Collected') return;

        const distKm = calculateDistanceKm(pos.lat, pos.lng, task.location.latitude, task.location.longitude);
        if (distKm <= 0.06) { // within 60 meters
            showArrivalBanner(task);
        }
    });
}

function showArrivalBanner(task) {
    const banner = document.getElementById('arrival-banner');
    if (!banner) return;

    banner.style.display = 'block';
    banner.innerHTML = `
        <div class="card card-dark-border" style="background-color: #ecfdf5; border-color: #059669; padding: 0.85rem 1.15rem; margin-bottom: 1rem; animation: pulse-warning 1.8s infinite;">
            <div class="flex-between" style="flex-wrap: wrap; gap: 0.5rem;">
                <div>
                    <strong style="color: #065f46; font-size: 1.05rem;">📍 In Range: Arrived at Bin ${task.binId} (${task.fillPercentage}% ${task.wasteType})</strong>
                    <div style="font-size: 0.8rem; color: #047857;">${task.location.address} • Vehicle is in pickup range!</div>
                </div>
                <div style="display: flex; gap: 0.5rem;">
                    <button onclick="updateTaskStatus('${task.binId}', 'Collected')" class="btn btn-primary btn-sm" style="background-color: #059669; border-color: #059669; font-weight: 800;">
                        ✓ Mark Collected Now (+20 pts)
                    </button>
                    <button onclick="document.getElementById('arrival-banner').style.display='none'" class="btn btn-secondary btn-sm" style="border: 1px solid #065f46; font-weight: 800;">
                        Dismiss
                    </button>
                </div>
            </div>
        </div>
    `;
}

/**
 * 8. ON-THE-WAY PROXIMITY RADAR SCANNER (No Admin Delay)
 */
async function scanNearbyRadar(pos) {
    const user = window.api.getUser() || {};
    try {
        const res = await window.api.get(`/bins/nearby-unassigned?latitude=${pos.lat}&longitude=${pos.lng}&maxDistanceKm=1.5&cleanerEmail=${encodeURIComponent(user.email || 'cleaner@gmail.com')}`);
        if (res && res.data && res.data.bins && res.data.bins.length > 0) {
            // Find unassigned bins that can be auto-claimed
            const unassignedNear = res.data.bins.filter(b => b.canAutoClaim);
            if (unassignedNear.length > 0) {
                const bestOpportunity = unassignedNear[0];
                showRadarOpportunityBanner(bestOpportunity);
            }
        }
    } catch (err) {
        // radar scan error handled gracefully
    }
}

window.scanNearbyRadarNow = function() {
    scanNearbyRadar(cleanerCurrentPos);
};

function showRadarOpportunityBanner(bin) {
    const radarHUD = document.getElementById('radar-hud-banner');
    if (!radarHUD) return;

    radarHUD.style.display = 'block';
    radarHUD.innerHTML = `
        <div class="card card-dark-border" style="background-color: #fef2f2; border-color: #dc2626; padding: 0.9rem 1.25rem; margin-bottom: 1.15rem; animation: pulse-danger 2s infinite;">
            <div class="flex-between" style="flex-wrap: wrap; gap: 0.5rem;">
                <div>
                    <div style="display: flex; align-items: center; gap: 0.4rem; margin-bottom: 2px;">
                        <span style="font-size: 1.2rem;">📡</span>
                        <strong style="color: #991b1b; font-size: 1.05rem;">
                            On-The-Way Opportunity: Bin ${bin.binId} (${bin.fillPercentage}% ${bin.wasteType})
                        </strong>
                        <span class="badge badge-admin" style="font-size: 0.72rem;">${bin.distanceKm} km off-path</span>
                    </div>
                    <div style="font-size: 0.82rem; color: #7f1d1d;">
                        ${bin.location.address} • <strong>No admin wait needed!</strong> Claim directly to auto-optimize road path.
                    </div>
                </div>
                <div style="display: flex; gap: 0.5rem; align-items: center;">
                    <button onclick="autoClaimOnTheWay('${bin.binId}')" class="btn btn-primary btn-sm" style="background-color: #dc2626; border-color: #dc2626; font-weight: 800; padding: 0.45rem 0.9rem;">
                        ⚡ Pick Up On-The-Way (+${bin.bonusPoints || 50} pts)
                    </button>
                    <button onclick="document.getElementById('radar-hud-banner').style.display='none'" class="btn btn-secondary btn-sm" style="border: 1.5px solid #991b1b; font-weight: 800;">
                        Skip
                    </button>
                </div>
            </div>
        </div>
    `;
}

/**
 * 9. AUTO-CLAIM ON-THE-WAY (No waiting for Admin!)
 */
window.autoClaimOnTheWay = async function(binId) {
    const user = window.api.getUser() || {};
    try {
        const res = await window.api.post(`/bins/${binId}/auto-claim`, {
            cleanerEmail: user.email || 'cleaner@gmail.com',
            cleanerName: user.name || 'Rahul Sharma (Lead Cleaner)'
        });

        if (res && res.data) {
            cleanerStats.greenPoints = res.data.cleanerPoints || (cleanerStats.greenPoints + 50);
            renderCleanerStats(cleanerStats);

            const radarHUD = document.getElementById('radar-hud-banner');
            if (radarHUD) radarHUD.style.display = 'none';

            // Show celebratory banner
            const rerouteBanner = document.getElementById('reroute-banner');
            if (rerouteBanner) {
                rerouteBanner.style.display = 'block';
                rerouteBanner.innerHTML = `
                    <div class="card card-dark-border" style="background-color: #ecfdf5; border-color: #059669; padding: 1rem; margin-bottom: 1.25rem;">
                        <strong style="color: #065f46; font-size: 1.05rem;">🏅 Auto-Claim Successful! +${res.data.pointsBonus} Green Points Awarded</strong>
                        <p style="color: #047857; font-size: 0.88rem; margin: 2px 0 0 0;">
                            Bin <strong>${binId}</strong> has been dynamically woven into your active road route.
                        </p>
                    </div>
                `;
            }

            // Reload tasks and re-render road route
            await loadCleanerTasks();
        }
    } catch (err) {
        alert(`Auto-claim failed: ${err.message}`);
    }
};

/**
 * 10. Update Status Transition & Award Points
 */
window.updateTaskStatus = async function(binId, newStatus) {
    const user = window.api.getUser() || {};
    try {
        const res = await window.apiFetch(`/bins/${binId}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: newStatus })
        });

        if (res) {
            const arrBanner = document.getElementById('arrival-banner');
            if (arrBanner) arrBanner.style.display = 'none';

            if (newStatus === 'Collected') {
                await window.apiFetch('/auth/cleaner/reward', {
                    method: 'PATCH',
                    body: JSON.stringify({
                        email: user.email || 'cleaner@gmail.com',
                        pointsDelta: 20,
                        type: 'prevented'
                    })
                });
                await loadCleanerStats();
            }
            await loadCleanerTasks();
        }
    } catch (err) {
        alert(`Status update failed: ${err.message}`);
    }
};

window.focusRouteStop = function(binId) {
    if (routeMarkers[binId] && cleanerMap) {
        const marker = routeMarkers[binId];
        cleanerMap.flyTo(marker.getLatLng(), 17, { animate: true });
        marker.openPopup();
        document.getElementById('cleaner-map').scrollIntoView({ behavior: 'smooth' });
    }
};

function updateCleanerMetrics(tasks) {
    const totalCount = tasks.length;
    const criticalCount = tasks.filter(t => t.priorityLevel === 'Critical').length;
    const collectedCount = tasks.filter(t => t.status === 'Collected').length;
    const remainingCount = totalCount - collectedCount;

    const elTotal = document.getElementById('cleaner-stat-total');
    const elCrit = document.getElementById('cleaner-stat-critical');
    const elColl = document.getElementById('cleaner-stat-collected');
    const elRem = document.getElementById('cleaner-stat-remaining');

    if (elTotal) elTotal.textContent = totalCount;
    if (elCrit) elCrit.textContent = criticalCount;
    if (elColl) elColl.textContent = collectedCount;
    if (elRem) elRem.textContent = remainingCount;
}

function startPeriodicRadarScan() {
    setInterval(() => {
        scanNearbyRadar(cleanerCurrentPos);
    }, 12000);
}

function calculateDistanceKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Number((R * c).toFixed(3));
}
