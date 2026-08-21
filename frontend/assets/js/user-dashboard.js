/**
 * ==========================================================================
 * CITIZEN USER DASHBOARD & SMART DUSTBIN LOCATOR (300M RANGE ACTIONS)
 * ==========================================================================
 */

let userMap = null;
let userLocation = { lat: 20.3537, lng: 85.8170 }; // Default campus coordinates
let userLocationMarker = null;
let allCampusBins = [];
let myReports = [];
let campusMarkers = {};
let navigationPolyline = null;
let currentView = 'all'; // 'all' | 'mine'
let currentUploadBase64 = '';

document.addEventListener('DOMContentLoaded', () => {
    const user = window.api.getUser();
    if (!user) {
        window.location.href = '/pages/login.html';
        return;
    }

    if (user.role === 'admin') {
        window.location.href = '/pages/smart-bin.html';
        return;
    } else if (user.role === 'cleaner') {
        window.location.href = '/pages/cleaner-tasks.html';
        return;
    }

    const nameEl = document.getElementById('user-display-name');
    if (nameEl) nameEl.textContent = user.name || 'Citizen';

    initUserMap();
    initModals();
    loadAllCampusData();
});

/**
 * 1. Initialize Citizen Map
 */
function initUserMap() {
    const mapEl = document.getElementById('user-map');
    if (!mapEl) return;

    userMap = L.map('user-map').setView([userLocation.lat, userLocation.lng], 15);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19
    }).addTo(userMap);

    // Add User Current Location Marker
    renderUserLocationMarker();

    // Try HTML5 Geolocation
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                userLocation.lat = pos.coords.latitude;
                userLocation.lng = pos.coords.longitude;
                renderUserLocationMarker();
                if (userMap) userMap.setView([userLocation.lat, userLocation.lng], 15);
                renderMapMarkers();
            },
            (err) => {
                console.log('[Geo] Using campus default GPS coordinates');
            }
        );
    }
}

function renderUserLocationMarker() {
    if (!userMap) return;
    if (userLocationMarker) userMap.removeLayer(userLocationMarker);

    const userIcon = L.divIcon({
        className: 'user-gps-marker',
        html: `
            <div style="
                background: #2563eb;
                color: #ffffff;
                font-weight: 900;
                font-size: 11px;
                padding: 4px 8px;
                border-radius: 9999px;
                border: 2.5px solid #ffffff;
                box-shadow: 0 4px 12px rgba(37,99,235,0.6);
                display: flex;
                align-items: center;
                gap: 4px;
                white-space: nowrap;
            ">
                <span style="font-size: 12px;">📍</span>
                <span>YOU ARE HERE</span>
            </div>
        `,
        iconSize: [110, 30],
        iconAnchor: [55, 15]
    });

    userLocationMarker = L.marker([userLocation.lat, userLocation.lng], { icon: userIcon, zIndexOffset: 1000 }).addTo(userMap);
    userLocationMarker.bindPopup(`
        <div style="font-family: 'Inter', sans-serif; font-size: 0.85rem; padding: 3px;">
            <strong>Your GPS Location</strong><br>
            <span style="color: #64748b; font-size: 0.75rem;">Lat: ${userLocation.lat.toFixed(4)}, Lng: ${userLocation.lng.toFixed(4)}</span>
        </div>
    `);
}

/**
 * 2. Load All Data (All Campus Bins + My Submitted Reports)
 */
async function loadAllCampusData() {
    const user = window.api.getUser() || {};
    try {
        // 1. Fetch all bins
        const binsRes = await window.api.get('/bins');
        if (binsRes && binsRes.data) {
            allCampusBins = binsRes.data;
        }

        // 2. Fetch my submitted reports
        const myRes = await window.api.get(`/bins?email=${encodeURIComponent(user.email || 'user@gmail.com')}`);
        if (myRes && myRes.data) {
            myReports = myRes.data;
        }

        updateMetrics();
        renderMapMarkers();
        renderMyReportsList();
        loadCitizenLeaderboard();
    } catch (err) {
        console.error('Failed to load campus data:', err);
    }
}

/**
 * 3. Update Metrics
 */
function updateMetrics() {
    const totalCampus = allCampusBins.length;
    const broken = allCampusBins.filter(b => b.maintenanceStatus === 'Broken' || b.maintenanceStatus === 'Missing').length;
    const operational = totalCampus - broken;
    const myTotal = myReports.length;

    const elTotal = document.getElementById('stat-total-campus-bins');
    const elOp = document.getElementById('stat-operational-bins');
    const elBroken = document.getElementById('stat-broken-bins');
    const elMy = document.getElementById('user-stat-total');

    if (elTotal) elTotal.textContent = totalCampus;
    if (elOp) elOp.textContent = operational;
    if (elBroken) elBroken.textContent = broken;
    if (elMy) elMy.textContent = myTotal;
}

/**
 * 4. Render Markers on Leaflet Map
 */
function renderMapMarkers() {
    if (!userMap) return;

    // Clear old markers
    Object.values(campusMarkers).forEach(m => userMap.removeLayer(m));
    campusMarkers = {};

    const binsToRender = currentView === 'mine' ? myReports : allCampusBins;

    binsToRender.forEach(bin => {
        const isBroken = bin.maintenanceStatus === 'Broken';
        const isMissing = bin.maintenanceStatus === 'Missing';
        const isCritical = bin.wasteCondition === 'Critical' || bin.fillPercentage >= 80;
        const isCleanRequested = bin.cleaningRequested && bin.cleaningRequested.isRequested;

        // Calculate distance from user in meters
        const distMeters = calculateDistanceMeters(
            userLocation.lat,
            userLocation.lng,
            bin.location.latitude,
            bin.location.longitude
        );

        let pinBg = '#059669'; // Green (Operational)
        let pinIcon = '🗑️';

        if (isMissing) {
            pinBg = '#7f1d1d'; // Dark Red
            pinIcon = '🚨';
        } else if (isBroken) {
            pinBg = '#dc2626'; // Red
            pinIcon = '⚠️';
        } else if (isCleanRequested) {
            pinBg = '#ea580c'; // Orange
            pinIcon = '🧹';
        } else if (isCritical) {
            pinBg = '#dc2626'; // Red
            pinIcon = '🔴';
        } else if (bin.fillPercentage >= 50) {
            pinBg = '#d97706'; // Amber
            pinIcon = '🟠';
        }

        const customIcon = L.divIcon({
            className: 'campus-bin-marker',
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
                    ${isCritical || isBroken || isMissing ? 'animation: pulse-danger 1.8s infinite;' : ''}
                ">
                    <span>${pinIcon}</span>
                    <span>${bin.binId}</span>
                    <span style="font-size: 9px; color: ${pinBg}; font-weight: 900;">${bin.fillPercentage}%</span>
                </div>
            `,
            iconSize: [88, 30],
            iconAnchor: [44, 15]
        });

        const isWithin300m = distMeters <= 300;
        const defaultThumbnail = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="150" viewBox="0 0 300 150"><rect width="300" height="150" fill="#0f172a"/><text x="150" y="80" fill="#fff" font-size="14" font-weight="bold" text-anchor="middle" font-family="sans-serif">SMART BIN #${bin.binId}</text></svg>`;
        const imgSrc = bin.imageUrl || ('data:image/svg+xml;base64,' + btoa(defaultThumbnail));

        const marker = L.marker([bin.location.latitude, bin.location.longitude], { icon: customIcon }).addTo(userMap);
        
        marker.bindPopup(`
            <div style="min-width: 250px; font-family: 'Inter', sans-serif; font-size: 0.85rem; color: #0f172a; padding: 4px;">
                <div style="margin-bottom: 8px; border-radius: 6px; overflow: hidden; border: 1.5px solid #0f172a;">
                    <img src="${imgSrc}" alt="Bin ${bin.binId}" style="width: 100%; height: 95px; object-fit: cover; display: block;">
                </div>
                
                <div class="flex-between" style="margin-bottom: 4px;">
                    <strong style="font-size: 1.05rem; color: #0f172a;">Smart Bin #${bin.binId}</strong>
                    <span style="background-color: ${pinBg}; color: #ffffff; font-weight: 800; font-size: 0.72rem; padding: 2px 6px; border-radius: 4px;">
                        ${bin.maintenanceStatus !== 'Operational' ? bin.maintenanceStatus.toUpperCase() : bin.wasteCondition.toUpperCase()}
                    </span>
                </div>

                <div style="margin-bottom: 6px; font-size: 0.82rem; color: #334155;">
                    <div>Waste Type: <strong>${bin.wasteType}</strong> (${bin.fillPercentage}% full)</div>
                    <div>Location: <strong>${bin.location.address || 'Central Campus'}</strong></div>
                </div>

                <!-- Distance Range Indicator -->
                <div style="background: #f8fafc; border: 1.5px solid ${isWithin300m ? '#86efac' : '#fca5a5'}; border-radius: 6px; padding: 5px 8px; margin-bottom: 8px; font-size: 0.78rem;">
                    <strong style="color: ${isWithin300m ? '#166534' : '#991b1b'};">
                        📍 ${distMeters}m from you (${isWithin300m ? 'Within 300m Range ✓' : 'Outside 300m Range'})
                    </strong>
                </div>

                ${isCleanRequested ? `
                    <div style="background: #fff7ed; border: 1px solid #fdba74; padding: 4px 6px; border-radius: 4px; color: #c2410c; font-size: 0.75rem; font-weight: 700; margin-bottom: 8px;">
                        🧹 Urgent Cleaning Already Requested!
                    </div>
                ` : ''}

                <!-- Action Buttons (300m Proximity Guarded) -->
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 6px;">
                    <button onclick="handleRequestCleaningClick('${bin.binId}', ${distMeters})" class="btn btn-sm" style="background-color: #059669; color: #ffffff; font-weight: 800; padding: 0.4rem 0.2rem; font-size: 0.75rem; border: none; border-radius: 5px; cursor: pointer;">
                        🟢 Request Cleaning
                    </button>
                    <button onclick="handleReportDamageClick('${bin.binId}', ${distMeters})" class="btn btn-sm" style="background-color: #dc2626; color: #ffffff; font-weight: 800; padding: 0.4rem 0.2rem; font-size: 0.75rem; border: none; border-radius: 5px; cursor: pointer;">
                        🔴 Report Broken/Lost
                    </button>
                </div>
            </div>
        `);

        campusMarkers[bin.binId] = marker;
    });
}

/**
 * 5. Map View Switcher (All Bins vs My Reports)
 */
window.switchMapView = function(view) {
    currentView = view;
    document.getElementById('tab-all-bins').classList.toggle('active', view === 'all');
    document.getElementById('tab-my-reports').classList.toggle('active', view === 'mine');
    renderMapMarkers();
};

/**
 * 6. FEATURE: 300m Action 1 - Request Cleaning (Green Button)
 */
window.handleRequestCleaningClick = async function(binId, distMeters) {
    const isDemoOverride = document.getElementById('chk-demo-override')?.checked;

    if (!isDemoOverride && distMeters > 300) {
        alert(`⚠️ You are ${distMeters}m away from Bin ${binId}.\nOn-site cleaning requests require being within 300 meters.\n(You can check 'Demo Mode' at top to test without GPS restriction).`);
        return;
    }

    try {
        const user = window.api.getUser() || {};
        const payload = {
            userLatitude: userLocation.lat,
            userLongitude: userLocation.lng,
            reporterEmail: user.email || 'citizen@smartcity.org',
            reporterName: user.name || 'Citizen',
            ignoreRange: isDemoOverride
        };

        const res = await window.api.post(`/bins/${binId}/request-cleaning`, payload);
        if (res && res.success) {
            alert(`✅ Success! Urgent cleaning request for Bin ${binId} has been sent to the cleaner dispatch queue.`);
            loadAllCampusData();
        }
    } catch (err) {
        alert(`Request Failed: ${err.message}`);
    }
};

/**
 * 7. FEATURE: 300m Action 2 - Report Broken / Missing (Red Button)
 */
window.handleReportDamageClick = function(binId, distMeters) {
    const isDemoOverride = document.getElementById('chk-demo-override')?.checked;

    if (!isDemoOverride && distMeters > 300) {
        alert(`⚠️ You are ${distMeters}m away from Bin ${binId}.\nOn-site damage reporting requires being within 300 meters.\n(You can check 'Demo Mode' at top to test without GPS restriction).`);
        return;
    }

    document.getElementById('damage-bin-id').value = binId;
    document.getElementById('damage-bin-id-display').textContent = binId;
    document.getElementById('damage-distance-display').textContent = `Distance: ${distMeters}m from your current position`;
    document.getElementById('damage-description').value = '';

    const modal = document.getElementById('damage-modal');
    if (modal) modal.style.display = 'flex';
};

window.closeDamageModal = function() {
    const modal = document.getElementById('damage-modal');
    if (modal) modal.style.display = 'none';
};

async function handleDamageFormSubmit(e) {
    e.preventDefault();

    const binId = document.getElementById('damage-bin-id').value;
    const issueType = document.getElementById('damage-issue-type').value;
    const description = document.getElementById('damage-description').value;
    const isDemoOverride = document.getElementById('chk-demo-override')?.checked;
    const user = window.api.getUser() || {};
    const submitBtn = document.getElementById('damage-submit-btn');

    try {
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Submitting Maintenance Ticket...';
        }

        const payload = {
            issueType,
            description,
            userLatitude: userLocation.lat,
            userLongitude: userLocation.lng,
            reporterEmail: user.email || 'citizen@smartcity.org',
            reporterName: user.name || 'Citizen',
            ignoreRange: isDemoOverride
        };

        const res = await window.api.post(`/bins/${binId}/report-damage`, payload);
        if (res && res.success) {
            alert(`🔴 Bin ${binId} reported as ${issueType}!\nA maintenance ticket has been opened for municipal admin review.`);
            closeDamageModal();
            loadAllCampusData();
        }
    } catch (err) {
        alert(`Failed to report damage: ${err.message}`);
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = '🔴 Submit Issue Report';
        }
    }
}

/**
 * 8. FEATURE: Smart Dustbin Locator by Category (Plastic / Solid / Liquid / Paper)
 */
window.locateNearestBin = async function(category) {
    document.querySelectorAll('.category-pill').forEach(btn => btn.classList.remove('active'));
    const activeBtn = document.getElementById(`cat-${category}`);
    if (activeBtn) activeBtn.classList.add('active');

    const clearBtn = document.getElementById('cat-clear');
    if (clearBtn) clearBtn.style.display = 'inline-flex';

    const hud = document.getElementById('locator-hud');
    if (hud) {
        hud.style.display = 'block';
        hud.innerHTML = `<div style="font-weight: 800; color: #0f172a;">Calculating road & walking route to nearest ${category.toUpperCase()} bin...</div>`;
    }

    try {
        const payload = {
            userLatitude: userLocation.lat,
            userLongitude: userLocation.lng,
            category
        };

        const res = await window.api.post('/bins/find-nearest', payload);
        if (res && res.data) {
            const { nearestBin, distanceMeters, walkTimeMin, routeCoordinates } = res.data;

            // Draw route on Leaflet Map
            if (navigationPolyline && userMap) {
                userMap.removeLayer(navigationPolyline);
            }

            if (routeCoordinates && routeCoordinates.length && userMap) {
                navigationPolyline = L.polyline(routeCoordinates, {
                    color: '#2563eb',
                    weight: 6,
                    opacity: 0.9,
                    dashArray: '8, 8'
                }).addTo(userMap);

                userMap.fitBounds(navigationPolyline.getBounds(), { padding: [50, 50] });
            }

            // Open the nearest bin's popup
            if (campusMarkers[nearestBin.binId]) {
                setTimeout(() => {
                    campusMarkers[nearestBin.binId].openPopup();
                }, 400);
            }

            // Render HUD Guidance Banner
            if (hud) {
                hud.innerHTML = `
                    <div class="flex-between" style="flex-wrap: wrap; gap: 0.5rem;">
                        <div>
                            <div style="font-weight: 900; font-size: 1.05rem; color: #1e3a8a; display: flex; align-items: center; gap: 0.4rem;">
                                <span>🧭</span>
                                <span>Nearest ${category.toUpperCase()} Dustbin: Bin ${nearestBin.binId} (${nearestBin.wasteType})</span>
                            </div>
                            <div style="font-size: 0.84rem; color: #1e40af; margin-top: 2px;">
                                📍 <strong>${distanceMeters}m away</strong> • ~<strong>${walkTimeMin} min walk</strong> • Current Fill: <strong>${nearestBin.fillPercentage}%</strong> (${nearestBin.location.address})
                            </div>
                        </div>
                        <button onclick="clearNavigationRoute()" class="btn btn-secondary btn-sm" style="border: 1.5px solid #1e3a8a; font-weight: 800;">
                            Clear Route
                        </button>
                    </div>
                `;
            }
        }
    } catch (err) {
        if (hud) {
            hud.innerHTML = `<div style="color: #991b1b; font-weight: 800;">❌ ${err.message || 'No matching operational bins found.'}</div>`;
        }
    }
};

window.clearNavigationRoute = function() {
    if (navigationPolyline && userMap) {
        userMap.removeLayer(navigationPolyline);
        navigationPolyline = null;
    }
    const hud = document.getElementById('locator-hud');
    if (hud) hud.style.display = 'none';

    const clearBtn = document.getElementById('cat-clear');
    if (clearBtn) clearBtn.style.display = 'none';

    document.querySelectorAll('.category-pill').forEach(btn => btn.classList.remove('active'));
};

/**
 * 9. Render Submitted Reports List
 */
function renderMyReportsList() {
    const container = document.getElementById('my-reports-list');
    if (!container) return;

    if (!myReports.length) {
        container.innerHTML = `
            <div class="card card-dark-border" style="text-align: center; padding: 2rem 1rem;">
                <div style="font-size: 1.05rem; font-weight: 800; color: #0f172a; margin-bottom: 0.25rem;">No Submitted Reports</div>
                <p style="font-size: 0.85rem; margin-bottom: 1rem;">Report overflowing or damaged smart bins in your neighborhood.</p>
                <button class="btn btn-primary btn-sm" onclick="openReportModal()">+ Report New Waste Bin</button>
            </div>
        `;
        return;
    }

    container.innerHTML = myReports.map(r => {
        let fillBoxClass = 'box-success';
        if (r.fillPercentage >= 80) fillBoxClass = 'box-danger';
        else if (r.fillPercentage >= 50) fillBoxClass = 'box-warning';

        return `
            <div class="card card-dark-border" style="margin-bottom: 1rem; padding: 1rem;">
                <div class="flex-between" style="border-bottom: 1.5px solid var(--border); padding-bottom: 0.5rem; margin-bottom: 0.6rem;">
                    <div style="display: flex; align-items: center; gap: 0.4rem;">
                        <span style="background-color: #0f172a; color: #ffffff; font-weight: 800; font-size: 0.72rem; padding: 0.15rem 0.5rem; border-radius: 4px;">
                            REPORT
                        </span>
                        <h3 style="font-size: 1.15rem; margin: 0; color: #0f172a;">${r.binId}</h3>
                    </div>
                    <span class="badge ${r.status === 'Collected' ? 'badge-collected' : 'badge-pending'}">
                        ${r.status.toUpperCase()}
                    </span>
                </div>

                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; margin-bottom: 0.5rem;">
                    <div class="info-box ${fillBoxClass}" style="padding: 0.4rem 0.6rem;">
                        <div style="font-size: 0.68rem; font-weight: 800; text-transform: uppercase;">Fill Level</div>
                        <div style="font-size: 1.1rem; font-weight: 900;">${r.fillPercentage}%</div>
                    </div>
                    <div class="info-box box-neutral" style="padding: 0.4rem 0.6rem;">
                        <div style="font-size: 0.68rem; font-weight: 800; text-transform: uppercase;">Waste Type</div>
                        <div style="font-size: 1.05rem; font-weight: 900;">${r.wasteType}</div>
                    </div>
                </div>

                <div style="font-size: 0.78rem; color: var(--text-secondary);">
                    📍 ${r.location.address || 'Smart City Zone'}
                </div>
            </div>
        `;
    }).join('');
}

/**
 * 9.5 Render Citizen Green Points Leaderboard
 */
async function loadCitizenLeaderboard() {
    const tbody = document.getElementById('citizen-leaderboard-tbody');
    if (!tbody) return;

    const user = window.api.getUser() || {};
    const myEmail = (user.email || '').toLowerCase();

    try {
        const res = await window.api.get('/bins/citizen-leaderboard');
        if (res && res.data && res.data.leaderboard) {
            const list = res.data.leaderboard;

            // Find my score
            const me = list.find(c => c.email.toLowerCase() === myEmail);
            const myPointsEl = document.getElementById('user-stat-green-points');
            if (myPointsEl) {
                myPointsEl.textContent = `${me ? me.greenPoints : 100} pts`;
            }

            tbody.innerHTML = list.map((c, i) => {
                const isMe = c.email.toLowerCase() === myEmail;
                let rankBadge = `<span style="font-weight: 800; color: #64748b;">#${c.rank}</span>`;
                if (c.rank === 1) rankBadge = `<span style="font-size: 1.1rem;">🥇</span> <strong style="color: #b45309;">#1</strong>`;
                else if (c.rank === 2) rankBadge = `<span style="font-size: 1.1rem;">🥈</span> <strong style="color: #475569;">#2</strong>`;
                else if (c.rank === 3) rankBadge = `<span style="font-size: 1.1rem;">🥉</span> <strong style="color: #78350f;">#3</strong>`;

                let rowBg = isMe ? 'background: #f0fdf4; border-left: 4px solid #16a34a;' : (i % 2 === 0 ? 'background: #ffffff;' : 'background: #f8fafc;');

                return `
                    <tr style="${rowBg} border-bottom: 1px solid #e2e8f0; transition: background 0.15s ease;">
                        <td style="padding: 0.65rem 0.8rem; font-weight: 800;">
                            ${rankBadge}
                        </td>
                        <td style="padding: 0.65rem 0.8rem;">
                            <div style="font-weight: 800; color: #0f172a; display: flex; align-items: center; gap: 0.35rem;">
                                <span>${c.name}</span>
                                ${isMe ? '<span style="font-size: 0.68rem; background: #16a34a; color: #ffffff; padding: 0.1rem 0.4rem; border-radius: 4px; font-weight: 800;">YOU</span>' : ''}
                            </div>
                            <div style="font-size: 0.72rem; color: #64748b;">${c.email}</div>
                        </td>
                        <td style="padding: 0.65rem 0.8rem; text-align: center; font-weight: 800; color: #0f172a;">
                            ${c.reportsCount} bins
                        </td>
                        <td style="padding: 0.65rem 0.8rem; text-align: right;">
                            <span style="font-weight: 900; color: #166534; font-size: 1.05rem;">
                                ${c.greenPoints}
                            </span>
                            <span style="font-size: 0.75rem; color: #15803d; font-weight: 700;"> pts</span>
                        </td>
                        <td style="padding: 0.65rem 0.8rem; text-align: center;">
                            <span class="badge ${c.isWeeklyWinner ? 'badge-critical' : 'badge-assigned'}" style="font-size: 0.72rem;">
                                ${c.badge}
                            </span>
                        </td>
                    </tr>
                `;
            }).join('');
        }
    } catch (err) {
        console.warn('Failed to load leaderboard:', err.message);
    }
}

/**
 * 10. Report New Bin Modal Helpers
 */
function initModals() {
    const fileInput = document.getElementById('user-image-input');
    const form = document.getElementById('user-report-form');
    const damageForm = document.getElementById('damage-report-form');

    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            if (e.target.files[0]) readUploadFile(e.target.files[0]);
        });
    }

    if (form) {
        form.addEventListener('submit', handleUserReportSubmit);
    }

    if (damageForm) {
        damageForm.addEventListener('submit', handleDamageFormSubmit);
    }

    const gpsBtn = document.getElementById('user-gps-btn');
    if (gpsBtn) {
        gpsBtn.addEventListener('click', () => {
            if (!navigator.geolocation) return;
            gpsBtn.textContent = 'Locating...';
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    document.getElementById('user-lat').value = pos.coords.latitude.toFixed(4);
                    document.getElementById('user-lng').value = pos.coords.longitude.toFixed(4);
                    gpsBtn.textContent = 'GPS Set ✓';
                },
                () => {
                    gpsBtn.textContent = 'Use GPS';
                }
            );
        });
    }
}

function readUploadFile(file) {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        const rawData = e.target.result;

        if (file.type.startsWith('image/')) {
            const img = new Image();
            img.onload = () => {
                const maxDim = 1200;
                let width = img.width;
                let height = img.height;

                if (width > maxDim || height > maxDim) {
                    if (width > height) {
                        height = Math.round((height * maxDim) / width);
                        width = maxDim;
                    } else {
                        width = Math.round((width * maxDim) / height);
                        height = maxDim;
                    }
                }

                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                currentUploadBase64 = canvas.toDataURL('image/jpeg', 0.88);
                const preview = document.getElementById('user-image-preview');
                const container = document.getElementById('user-preview-container');
                const text = document.getElementById('user-drop-text');

                if (preview) preview.src = currentUploadBase64;
                if (container) container.style.display = 'block';
                if (text) text.style.display = 'none';
            };
            img.onerror = () => {
                currentUploadBase64 = rawData;
                const preview = document.getElementById('user-image-preview');
                const container = document.getElementById('user-preview-container');
                const text = document.getElementById('user-drop-text');

                if (preview) preview.src = currentUploadBase64;
                if (container) container.style.display = 'block';
                if (text) text.style.display = 'none';
            };
            img.src = rawData;
        } else {
            currentUploadBase64 = rawData;
            const preview = document.getElementById('user-image-preview');
            const container = document.getElementById('user-preview-container');
            const text = document.getElementById('user-drop-text');

            if (preview) preview.src = currentUploadBase64;
            if (container) container.style.display = 'block';
            if (text) text.style.display = 'none';
        }
    };
    reader.readAsDataURL(file);
}

window.goToWizardStep = function(step) {
    if (step === 2 || step === 3) {
        if (!currentUploadBase64) {
            alert('Please select or upload a photo of the waste bin first (or click a Demo sample)!');
            return;
        }
    }

    const s1 = document.getElementById('wizard-step-1');
    const s2 = document.getElementById('wizard-step-2');
    const s3 = document.getElementById('wizard-step-3');

    const p1 = document.getElementById('step-pill-1');
    const p2 = document.getElementById('step-pill-2');
    const p3 = document.getElementById('step-pill-3');

    if (s1) s1.style.display = step === 1 ? 'block' : 'none';
    if (s2) s2.style.display = step === 2 ? 'block' : 'none';
    if (s3) s3.style.display = step === 3 ? 'block' : 'none';

    if (p1) {
        p1.style.background = step === 1 ? '#0f172a' : '#e2e8f0';
        p1.style.color = step === 1 ? '#ffffff' : '#64748b';
    }
    if (p2) {
        p2.style.background = step === 2 ? '#0f172a' : '#e2e8f0';
        p2.style.color = step === 2 ? '#ffffff' : '#64748b';
    }
    if (p3) {
        p3.style.background = step === 3 ? '#0f172a' : '#e2e8f0';
        p3.style.color = step === 3 ? '#ffffff' : '#64748b';
    }
};

window.loadUserSample = function(type) {
    const samples = {
        mixed: `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><rect width="300" height="200" fill="#0f172a"/><rect x="80" y="40" width="140" height="130" fill="#334155" rx="4"/><rect x="90" y="70" width="120" height="90" fill="#eab308" rx="2"/><text x="150" y="30" fill="#f8fafc" font-size="12" text-anchor="middle" font-family="sans-serif">87% MIXED WASTE BIN</text></svg>`,
        overflow: `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><rect width="300" height="200" fill="#0f172a"/><rect x="80" y="60" width="140" height="110" fill="#334155" rx="4"/><ellipse cx="150" cy="50" rx="70" ry="20" fill="#ef4444"/><text x="150" y="30" fill="#ef4444" font-size="12" text-anchor="middle" font-family="sans-serif">OVERFLOWING ORGANIC BIN</text></svg>`,
        plastic: `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><rect width="300" height="200" fill="#0f172a"/><rect x="80" y="40" width="140" height="130" fill="#1e293b" rx="4" stroke="#334155"/><rect x="95" y="80" width="110" height="80" fill="#10b981" rx="2"/><text x="150" y="30" fill="#10b981" font-size="12" font-weight="bold" text-anchor="middle" font-family="sans-serif">45% PLASTIC RECYCLING BIN</text></svg>`
    };

    if (samples[type]) {
        currentUploadBase64 = 'data:image/svg+xml;base64,' + btoa(samples[type]);
        const preview = document.getElementById('user-image-preview');
        const container = document.getElementById('user-preview-container');
        const text = document.getElementById('user-drop-text');

        if (preview) preview.src = currentUploadBase64;
        if (container) container.style.display = 'block';
        if (text) text.style.display = 'none';
    }
};

window.openReportModal = function() {
    const modal = document.getElementById('report-modal');
    if (modal) modal.style.display = 'flex';
    goToWizardStep(1);
};

window.closeReportModal = function() {
    const modal = document.getElementById('report-modal');
    if (modal) modal.style.display = 'none';
    const errorBanner = document.getElementById('user-report-error');
    if (errorBanner) errorBanner.style.display = 'none';
};

async function handleUserReportSubmit(e) {
    e.preventDefault();
    if (!currentUploadBase64) {
        alert('Please upload or select a bin photo');
        goToWizardStep(1);
        return;
    }

    const lat = parseFloat(document.getElementById('user-lat').value) || 20.3537;
    const lng = parseFloat(document.getElementById('user-lng').value) || 85.8170;
    const address = document.getElementById('user-landmark').value || 'Campus 3 Food Court';
    const submitBtn = document.getElementById('user-submit-btn');
    const errorBanner = document.getElementById('user-report-error');
    const user = window.api.getUser() || {};

    if (errorBanner) errorBanner.style.display = 'none';

    // Extract Layer 2 (4 Segregation Questions)
    const plasticPresence = document.querySelector('input[name="survey-plastic"]:checked')?.value || 'some';
    const organicPresence = document.querySelector('input[name="survey-organic"]:checked')?.value || 'some';
    const paperPresence = document.querySelector('input[name="survey-paper"]:checked')?.value || 'none';
    const metalPresence = document.querySelector('input[name="survey-metal"]:checked')?.value || 'none';

    // Extract Layer 3 (Observed Items & Remarks)
    const checkedItems = Array.from(document.querySelectorAll('input[name="observed-items"]:checked')).map(cb => cb.value);
    const citizenRemarks = document.getElementById('citizen-remarks')?.value || '';

    const segregationSurvey = {
        plasticPresence,
        organicPresence,
        paperPresence,
        metalPresence,
        observedItems: checkedItems,
        citizenRemarks
    };

    try {
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Analyzing with Gemini Flash...';
        }

        const payload = {
            imageBase64: currentUploadBase64,
            latitude: lat,
            longitude: lng,
            address,
            reportedByName: user.name || 'Citizen User',
            reportedByEmail: user.email || 'user@gmail.com',
            segregationSurvey
        };

        const res = await window.api.post('/bins/analyze', payload);
        if (res && res.data) {
            const newBin = res.data;
            closeReportModal();
            await loadAllCampusData();

            // Highlight earned points
            const pointsEl = document.getElementById('user-stat-green-points');
            if (pointsEl && newBin.citizenPoints) {
                pointsEl.textContent = `${newBin.citizenPoints} pts`;
                pointsEl.style.transform = 'scale(1.15)';
                setTimeout(() => { pointsEl.style.transform = 'scale(1)'; }, 600);
            }

            if (userMap && campusMarkers[newBin.binId]) {
                userMap.flyTo([newBin.location.latitude, newBin.location.longitude], 16, { animate: true, duration: 1.2 });
                setTimeout(() => {
                    if (campusMarkers[newBin.binId]) campusMarkers[newBin.binId].openPopup();
                }, 1300);
            }
        }
    } catch (err) {
        if (errorBanner) {
            errorBanner.style.display = 'block';
            errorBanner.innerHTML = `
                <div class="card card-dark-border" style="background-color: #fef2f2; border-color: #dc2626; padding: 0.75rem 1rem; margin-top: 0.75rem;">
                    <div style="color: #991b1b; font-weight: 800; font-size: 0.9rem; margin-bottom: 2px;">
                        🚫 AI Verification Rejected Image
                    </div>
                    <div style="color: #7f1d1d; font-size: 0.82rem;">
                        ${err.message || 'The uploaded photo does not appear to be a waste bin or garbage site. Please upload a clear photo of waste.'}
                    </div>
                </div>
            `;
        } else {
            alert(`Submission Error: ${err.message}`);
        }
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = '🚀 Analyze & Publish to Map';
        }
    }
}

/**
 * 11. Haversine Distance Calculation (Meters)
 */
function calculateDistanceMeters(lat1, lon1, lat2, lon2) {
    const R = 6371e3; // Earth radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
        Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
        Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return Math.round(R * c);
}
