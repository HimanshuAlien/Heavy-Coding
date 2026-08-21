/**
 * ==========================================================================
 * SMART BIN AI ANALYZER & PREDICTIVE GEOGRAPHIC MAP (Features 1, 2 & 5)
 * Visualizes:
 * 🟢 Normal (<50%)
 * 🟠 Needs Collection (50-79%)
 * 🟡 Predicted Critical (Forecasted to turn critical in <=4h)
 * 🔴 Critical Now (>=80% or overflow)
 * Plus: AI Waste Segregation Composition & Campus Analytics
 * ==========================================================================
 */

let map = null;
let binMarkers = {};
let selectedBinForAssignment = null;
let currentImageBase64 = '';
let availableCleaners = [];

// Sample Base64 SVG bins for instant testing
const SAMPLE_BINS = {
    plastic: {
        name: 'Plastic Beverage Waste (45%)',
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="260" viewBox="0 0 400 260"><rect width="400" height="260" fill="#0f172a"/><rect x="100" y="40" width="200" height="180" fill="#1e293b" rx="8" stroke="#334155" stroke-width="2"/><rect x="115" y="80" width="170" height="130" fill="#10b981" rx="4" opacity="0.9"/><text x="200" y="30" fill="#f8fafc" font-size="14" font-weight="bold" text-anchor="middle" font-family="sans-serif">SMART BIN - PLASTIC</text><text x="200" y="150" fill="#ffffff" font-size="28" font-weight="900" text-anchor="middle" font-family="sans-serif">45% FULL</text><text x="200" y="180" fill="#ffffff" font-size="13" font-weight="bold" text-anchor="middle" font-family="sans-serif">PLASTIC WASTE</text></svg>`
    },
    mixed: {
        name: 'Mixed Municipal Waste (87%)',
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="260" viewBox="0 0 400 260"><rect width="400" height="260" fill="#0f172a"/><rect x="100" y="40" width="200" height="180" fill="#1e293b" rx="8" stroke="#334155" stroke-width="2"/><rect x="115" y="80" width="170" height="130" fill="#f59e0b" rx="4" opacity="0.9"/><text x="200" y="30" fill="#f8fafc" font-size="14" font-weight="bold" text-anchor="middle" font-family="sans-serif">SMART BIN - MIXED</text><text x="200" y="150" fill="#ffffff" font-size="28" font-weight="900" text-anchor="middle" font-family="sans-serif">87% FULL</text><text x="200" y="180" fill="#ffffff" font-size="13" font-weight="bold" text-anchor="middle" font-family="sans-serif">MIXED WASTE</text></svg>`
    },
    overflow: {
        name: 'Organic Waste Overflow (95%)',
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="260" viewBox="0 0 400 260"><rect width="400" height="260" fill="#0f172a"/><rect x="100" y="40" width="200" height="180" fill="#1e293b" rx="8" stroke="#334155" stroke-width="2"/><rect x="115" y="80" width="170" height="130" fill="#ef4444" rx="4" opacity="0.9"/><text x="200" y="30" fill="#ef4444" font-size="14" font-weight="bold" text-anchor="middle" font-family="sans-serif">CRITICAL OVERFLOW ALARM</text><text x="200" y="150" fill="#ffffff" font-size="28" font-weight="900" text-anchor="middle" font-family="sans-serif">95% FULL</text><text x="200" y="180" fill="#ffffff" font-size="13" font-weight="bold" text-anchor="middle" font-family="sans-serif">ORGANIC WASTE</text></svg>`
    }
};

document.addEventListener('DOMContentLoaded', () => {
    initLeafletMap();
    initUploadHandlers();
    initLocationHelpers();
    initCleanerModal();
    loadCleanersList();
    loadAllBins();
    loadSegregationAnalytics();

    loadSampleImage('mixed');
});

/**
 * 1. Initialize Leaflet Map
 */
function initLeafletMap() {
    const mapElement = document.getElementById('bin-map');
    if (!mapElement) return;

    map = L.map('bin-map').setView([20.3537, 85.8170], 14);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
        maxZoom: 19
    }).addTo(map);

    map.on('click', (e) => {
        const { lat, lng } = e.latlng;
        setReportCoordinates(lat, lng, 'Selected from Map');
    });
}

function setReportCoordinates(lat, lng, address = '') {
    const latInput = document.getElementById('bin-lat');
    const lngInput = document.getElementById('bin-lng');
    const addressInput = document.getElementById('bin-address');

    if (latInput) latInput.value = Number(lat).toFixed(4);
    if (lngInput) lngInput.value = Number(lng).toFixed(4);
    if (addressInput && address) addressInput.value = address;
}

/**
 * 2. Load Cleaners for Assignment Dropdown
 */
async function loadCleanersList() {
    try {
        const res = await window.api.get('/bins/cleaners');
        if (res && res.data) {
            availableCleaners = res.data;
            const select = document.getElementById('cleaner-select');
            if (select) {
                select.innerHTML = availableCleaners.map(c => `
                    <option value="${c.email}" data-id="${c._id}" data-name="${c.name}">
                        ${c.name} (${c.email}) - ${c.greenPoints || 0} pts
                    </option>
                `).join('');
            }
        }
    } catch (err) {
        console.error('Failed to load cleaners:', err);
    }
}

/**
 * 3. Location Helper
 */
function initLocationHelpers() {
    const gpsBtn = document.getElementById('btn-gps');
    if (gpsBtn) {
        gpsBtn.addEventListener('click', () => {
            if (!navigator.geolocation) {
                alert('Geolocation not supported in browser');
                return;
            }

            gpsBtn.disabled = true;
            gpsBtn.textContent = 'Locating...';

            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    const { latitude, longitude } = pos.coords;
                    setReportCoordinates(latitude, longitude, 'Current GPS Location');
                    if (map) map.flyTo([latitude, longitude], 16);
                    gpsBtn.disabled = false;
                    gpsBtn.textContent = 'Use GPS';
                },
                () => {
                    setReportCoordinates(20.3537, 85.8170, 'KIIT Campus Zone');
                    gpsBtn.disabled = false;
                    gpsBtn.textContent = 'Use GPS';
                },
                { timeout: 8000 }
            );
        });
    }
}

/**
 * 4. File Upload & Samples
 */
function initUploadHandlers() {
    const fileInput = document.getElementById('bin-image-input');
    const dropZone = document.getElementById('image-drop-zone');

    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) handleFileSelected(file);
        });
    }

    if (dropZone) {
        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.style.borderColor = 'var(--primary)';
        });
        dropZone.addEventListener('dragleave', () => {
            dropZone.style.borderColor = '#0f172a';
        });
        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.style.borderColor = '#0f172a';
            if (e.dataTransfer.files.length) {
                handleFileSelected(e.dataTransfer.files[0]);
            }
        });
    }

    const form = document.getElementById('smart-bin-form');
    if (form) {
        form.addEventListener('submit', handleBinAnalysisSubmit);
    }
}

function handleFileSelected(file) {
    if (!file) return;

    // Show instant temporary preview while reading
    const reader = new FileReader();
    reader.onload = (e) => {
        const rawData = e.target.result;

        // If it's an image, compress/resize to ~1200px max on canvas for rapid analysis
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

                // Export as clean JPEG data URL
                currentImageBase64 = canvas.toDataURL('image/jpeg', 0.88);
                displayImagePreview(currentImageBase64);
            };
            img.onerror = () => {
                currentImageBase64 = rawData;
                displayImagePreview(currentImageBase64);
            };
            img.src = rawData;
        } else {
            currentImageBase64 = rawData;
            displayImagePreview(currentImageBase64);
        }
    };
    reader.readAsDataURL(file);
}

function displayImagePreview(src) {
    const previewImg = document.getElementById('image-preview');
    const previewContainer = document.getElementById('preview-container');
    const dropZoneText = document.getElementById('drop-zone-text');

    if (previewImg) previewImg.src = src;
    if (previewContainer) previewContainer.style.display = 'block';
    if (dropZoneText) dropZoneText.style.display = 'none';
}

window.loadSampleImage = function(sampleKey) {
    const sample = SAMPLE_BINS[sampleKey];
    if (!sample) return;

    const svgBase64 = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(sample.svg)));
    currentImageBase64 = svgBase64;
    displayImagePreview(svgBase64);
};

/**
 * 5. Submit & Analyze with Gemini Flash (Features 1 & 5)
 */
async function handleBinAnalysisSubmit(e) {
    e.preventDefault();

    if (!currentImageBase64) {
        alert('Please select or upload a bin photo');
        return;
    }

    const lat = parseFloat(document.getElementById('bin-lat').value) || 20.3537;
    const lng = parseFloat(document.getElementById('bin-lng').value) || 85.8170;
    const address = document.getElementById('bin-address').value || 'Smart City Zone';
    const submitBtn = document.getElementById('btn-analyze-submit');
    const loader = document.getElementById('analyzer-loader');
    const resultsContainer = document.getElementById('ai-results-card');

    try {
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Processing with Gemini Flash...';
        }
        if (loader) loader.style.display = 'block';
        if (resultsContainer) resultsContainer.style.display = 'none';

        const user = window.api.getUser() || {};
        const payload = {
            imageBase64: currentImageBase64,
            latitude: lat,
            longitude: lng,
            address,
            reportedByName: user.name || 'Citizen Reporter',
            reportedByEmail: user.email || 'citizen@smartcity.org'
        };

        const response = await window.api.post('/bins/analyze', payload);

        const errorBanner = document.getElementById('ai-error-banner');
        if (errorBanner) errorBanner.style.display = 'none';

        if (response && response.data) {
            const bin = response.data;
            renderAiResults(bin);
            addBinMarkerToMap(bin);

            if (map) {
                map.flyTo([bin.location.latitude, bin.location.longitude], 16, { animate: true, duration: 1.2 });
                setTimeout(() => {
                    if (binMarkers[bin.binId]) binMarkers[bin.binId].openPopup();
                }, 1300);
            }

            loadAllBins();
            loadSegregationAnalytics();
        }
    } catch (error) {
        const errorBanner = document.getElementById('ai-error-banner');
        if (errorBanner) {
            errorBanner.style.display = 'block';
            errorBanner.innerHTML = `
                <div class="card card-dark-border" style="background-color: #fef2f2; border-color: #dc2626; padding: 0.9rem 1rem; margin-top: 1rem;">
                    <div style="display: flex; align-items: center; gap: 0.4rem; color: #991b1b; font-weight: 800; font-size: 0.95rem; margin-bottom: 3px;">
                        <span>🚫</span>
                        <span>AI Validation Failed (Fake/Invalid Image)</span>
                    </div>
                    <p style="color: #7f1d1d; font-size: 0.84rem; margin: 0; line-height: 1.4;">
                        ${error.message || 'The uploaded image does not show a waste bin or garbage site. Please upload a clear photo of waste.'}
                    </p>
                </div>
            `;
        } else {
            alert(`Analysis Error: ${error.message}`);
        }
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Analyze & Register with Gemini Flash';
        }
        if (loader) loader.style.display = 'none';
    }
}

/**
 * 6. Render Structured AI Results (Features 1 & 5)
 */
function renderAiResults(bin) {
    const resultsContainer = document.getElementById('ai-results-card');
    if (!resultsContainer) return;

    document.getElementById('res-bin-id').textContent = bin.binId;
    document.getElementById('res-waste-type').textContent = bin.wasteType;
    document.getElementById('res-fill-percentage').textContent = `${bin.fillPercentage}%`;
    document.getElementById('res-overflow').textContent = bin.overflowDetected;
    document.getElementById('res-condition').textContent = bin.wasteCondition;
    document.getElementById('res-description').textContent = bin.description;

    // Segregation Score & Composition
    const segScoreEl = document.getElementById('res-seg-score');
    if (segScoreEl) segScoreEl.textContent = `${bin.segregationScore || 70}/100`;

    const segIssueEl = document.getElementById('res-seg-issue');
    if (segIssueEl) segIssueEl.textContent = bin.segregationIssue || 'Standard source segregation.';

    // Predictive Rate
    const predRateEl = document.getElementById('res-pred-rate');
    if (predRateEl && bin.prediction) {
        predRateEl.textContent = `+${bin.prediction.hourlyFillRate || 7.5}% / hr`;
    }

    resultsContainer.style.display = 'block';
}

/**
 * 7. Load All Bins
 */
async function loadAllBins() {
    try {
        const response = await window.api.get('/bins');
        if (response && response.data) {
            const bins = response.data;
            renderBinsOnMap(bins);
            renderBinsTable(bins);
            updateStatsCounter(bins);
        }
    } catch (err) {
        console.error('Failed to load bins:', err);
    }
}

/**
 * 8. Render Bins on Map (Feature 2: Predictive Geographic Layer - 🟡 Yellow Pins)
 */
function renderBinsOnMap(bins) {
    if (!map) return;

    Object.values(binMarkers).forEach(m => map.removeLayer(m));
    binMarkers = {};

    bins.forEach(bin => {
        addBinMarkerToMap(bin);
    });
}

function addBinMarkerToMap(bin) {
    if (!map || !bin.location || !bin.location.latitude || !bin.location.longitude) return;

    const isCritical = bin.wasteCondition === 'Critical' || bin.fillPercentage >= 80 || bin.overflowDetected === 'Yes';
    const isAssigned = bin.status === 'Assigned' || bin.status === 'In Progress';
    const isPredictedCritical = !isCritical && bin.prediction && bin.prediction.isPredictedCritical;
    const isWarning = !isCritical && !isPredictedCritical && (bin.wasteCondition === 'Needs Collection' || bin.fillPercentage >= 50);

    let pinColor = '#059669'; // Green: Normal
    let statusLabel = 'Normal';

    if (isAssigned) {
        pinColor = '#2563eb'; // Blue
        statusLabel = bin.status;
    } else if (isCritical) {
        pinColor = '#dc2626'; // Red: Critical Now
        statusLabel = 'Critical';
    } else if (isPredictedCritical) {
        pinColor = '#eab308'; // Yellow: Predicted Critical (Feature 2)
        statusLabel = 'Pred. Critical';
    } else if (isWarning) {
        pinColor = '#d97706'; // Amber: Needs Collection
        statusLabel = 'Needs Collection';
    }

    const markerHtml = `
        <div style="
            background-color: #0f172a;
            color: #ffffff;
            font-weight: 800;
            font-size: 11px;
            padding: 4px 8px;
            border-radius: 6px;
            border: 2px solid ${pinColor};
            display: flex;
            align-items: center;
            gap: 5px;
            white-space: nowrap;
            box-shadow: 0 4px 12px rgba(0,0,0,0.35);
            ${isCritical ? 'animation: pulse-danger 1.8s infinite;' : (isPredictedCritical ? 'animation: pulse-warning 2s infinite;' : '')}
        ">
            ${isCritical ? '<span class="alarm-icon" style="font-size: 12px;">🚨</span>' : (isPredictedCritical ? '<span style="font-size: 11px;">🟡</span>' : `<span style="width: 8px; height: 8px; background-color: ${pinColor}; border-radius: 50%;"></span>`)}
            <span style="letter-spacing: 0.02em;">${bin.binId}</span>
            <span style="color: ${pinColor}; font-size: 10px; font-weight: 900;">${bin.fillPercentage}%</span>
        </div>
    `;

    const customIcon = L.divIcon({
        className: 'bin-marker-label',
        html: markerHtml,
        iconSize: [95, 28],
        iconAnchor: [47, 14]
    });

    const marker = L.marker([bin.location.latitude, bin.location.longitude], { icon: customIcon }).addTo(map);

    const defaultThumbnail = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="150" viewBox="0 0 300 150"><rect width="300" height="150" fill="#0f172a"/><text x="150" y="80" fill="#fff" font-size="14" font-weight="bold" text-anchor="middle" font-family="sans-serif">SMART BIN ${bin.binId}</text></svg>`;
    const imgSrc = bin.imageUrl || ('data:image/svg+xml;base64,' + btoa(defaultThumbnail));

    // Forecast Pills HTML (Feature 1 & 2)
    const forecastHtml = bin.prediction && bin.prediction.forecast ? bin.prediction.forecast.slice(0, 3).map(f => `
        <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 4px; padding: 3px 6px; text-align: center;">
            <div style="font-size: 0.68rem; font-weight: 800; color: #64748b;">+${f.hour} hr</div>
            <div style="font-size: 0.85rem; font-weight: 900; color: ${f.fillPercentage >= 85 ? '#dc2626' : (f.fillPercentage >= 70 ? '#d97706' : '#059669')};">${f.fillPercentage}%</div>
        </div>
    `).join('') : '';

    // Waste Composition & Segregation HTML (Feature 5)
    const comp = bin.wasteComposition || { plastic: 40, organic: 35, paper: 15, metal: 10 };
    const segScore = bin.segregationScore || 70;

    const popupContent = `
        <div style="min-width: 275px; max-width: 300px; font-family: 'Inter', sans-serif; color: #0f172a; padding: 4px;">
            
            <!-- Image Thumbnail -->
            <div style="margin-bottom: 8px; border-radius: 8px; overflow: hidden; border: 1.5px solid #0f172a;">
                <img src="${imgSrc}" alt="Bin ${bin.binId}" style="width: 100%; height: 110px; object-fit: cover; display: block;">
            </div>

            <!-- Popup Header -->
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 4px;">
                <strong style="font-size: 1.15rem; color: #0f172a;">Bin ${bin.binId}</strong>
                <span class="badge ${isCritical ? 'badge-admin' : (isPredictedCritical ? 'badge-warning' : 'badge-success')}" style="font-size: 0.75rem;">
                    ${isPredictedCritical ? '🟡 Predicted Critical' : bin.status}
                </span>
            </div>

            <!-- Detail Grid -->
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px; font-size: 0.82rem; margin-bottom: 8px;">
                <div>Waste: <strong style="color: #0f172a;">${bin.wasteType}</strong></div>
                <div>Fill: <strong style="color: ${pinColor}; font-size: 0.95rem;">${bin.fillPercentage}%</strong></div>
                <div>Condition: <strong style="color: ${pinColor};">${bin.wasteCondition}</strong></div>
                <div>Overflow: <strong style="color: ${bin.overflowDetected === 'Yes' ? '#dc2626' : '#0f172a'};">${bin.overflowDetected}</strong></div>
            </div>

            <!-- Feature 1 & 2: Predictive Hourly Forecast Box -->
            <div style="background: ${isPredictedCritical ? '#fef3c7' : '#f1f5f9'}; border: 1.5px solid ${isPredictedCritical ? '#fbbf24' : '#cbd5e1'}; border-radius: 6px; padding: 6px 8px; margin-bottom: 8px;">
                <div style="display: flex; justify-content: space-between; font-size: 0.72rem; font-weight: 800; color: #0f172a; margin-bottom: 4px;">
                    <span>🔮 PREDICTIVE FORECAST</span>
                    <span style="color: #d97706;">+${bin.prediction ? bin.prediction.hourlyFillRate : 7.5}%/hr</span>
                </div>
                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; margin-bottom: 4px;">
                    ${forecastHtml}
                </div>
                <div style="font-size: 0.72rem; color: #334155; font-weight: 600;">
                    ${isPredictedCritical ? `⚠️ Reaches Critical in <strong>~${bin.prediction ? bin.prediction.predictedCriticalHours : 3} hrs</strong>` : (bin.prediction ? bin.prediction.recommendation : 'Routine monitoring')}
                </div>
            </div>

            <!-- Feature 5: Waste Composition & Segregation Quality -->
            <div style="background: #ffffff; border: 1.5px solid #0f172a; border-radius: 6px; padding: 6px 8px; margin-bottom: 8px;">
                <div style="display: flex; justify-content: space-between; font-size: 0.72rem; font-weight: 800; color: #0f172a; margin-bottom: 4px;">
                    <span>♻️ SEGREGATION QUALITY</span>
                    <span style="color: ${segScore >= 80 ? '#166534' : (segScore >= 60 ? '#d97706' : '#dc2626')};">${segScore}/100</span>
                </div>
                <div style="font-size: 0.7rem; color: #475569; display: flex; justify-content: space-between; font-weight: 700;">
                    <span>🧴 Plastic: ${comp.plastic}%</span>
                    <span>🥗 Organic: ${comp.organic}%</span>
                    <span>📦 Paper: ${comp.paper}%</span>
                    <span>🥫 Metal: ${comp.metal}%</span>
                </div>
            </div>

            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 4px; padding: 4px 6px; font-size: 0.78rem; margin-bottom: 8px;">
                Location: <strong>${bin.location.address || 'Smart City Zone'}</strong>
            </div>

            <button 
                onclick="openAssignCleanerModal('${bin.binId}')" 
                class="btn btn-primary btn-block"
                style="padding: 6px 12px; font-size: 0.85rem; font-weight: 800;"
            >
                Assign Cleaner
            </button>
        </div>
    `;

    marker.bindPopup(popupContent);
    binMarkers[bin.binId] = marker;
}

/**
 * 9. Render Table with Predictions & Explainable Priority
 */
function renderBinsTable(bins) {
    const tableBody = document.getElementById('bins-table-body');
    if (!tableBody) return;

    if (!bins.length) {
        tableBody.innerHTML = '<tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 2rem; font-size: 1rem;">No smart bins recorded yet.</td></tr>';
        return;
    }

    tableBody.innerHTML = bins.map(b => {
        const isCritical = b.wasteCondition === 'Critical' || b.fillPercentage >= 80;
        const isPredicted = b.prediction && b.prediction.isPredictedCritical;

        return `
            <tr style="border-bottom: 1.5px solid var(--border); ${isCritical ? 'background-color: rgba(254, 226, 226, 0.4);' : (isPredicted ? 'background-color: rgba(254, 243, 199, 0.4);' : '')}">
                <td style="padding: 0.85rem 0.9rem; font-weight: 800; font-size: 1rem; color: #0f172a;">
                    ${isCritical ? '🚨 ' : (isPredicted ? '🟡 ' : '')}${b.binId}
                </td>
                <td style="padding: 0.85rem 0.9rem; font-weight: 700; font-size: 0.95rem;">${b.wasteType}</td>
                <td style="padding: 0.85rem 0.9rem;">
                    <div style="display: flex; align-items: center; gap: 0.5rem;">
                        <span style="font-weight: 900; font-size: 1.05rem; color: ${b.fillPercentage >= 80 ? '#dc2626' : (b.fillPercentage >= 50 ? '#d97706' : '#059669')};">${b.fillPercentage}%</span>
                        <div style="flex: 1; height: 7px; background-color: #e2e8f0; border-radius: 4px; min-width: 50px; overflow: hidden;">
                            <div style="width: ${b.fillPercentage}%; height: 100%; background-color: ${b.fillPercentage >= 80 ? '#dc2626' : (b.fillPercentage >= 50 ? '#d97706' : '#059669')};"></div>
                        </div>
                    </div>
                </td>
                <td style="padding: 0.85rem 0.9rem; font-size: 0.85rem; font-weight: 700;">
                    ${isPredicted ? `<span style="color: #b45309; font-weight: 800;">🟡 +${b.prediction.hourlyFillRate}%/hr (~${b.prediction.predictedCriticalHours}h)</span>` : `<span style="color: #64748b;">+${b.prediction ? b.prediction.hourlyFillRate : 5}%/hr</span>`}
                </td>
                <td style="padding: 0.85rem 0.9rem;">
                    <span class="badge ${b.segregationScore >= 80 ? 'badge-success' : (b.segregationScore >= 60 ? 'badge-warning' : 'badge-admin')}">
                        ${b.segregationScore || 70}/100
                    </span>
                </td>
                <td style="padding: 0.85rem 0.9rem;">
                    <span style="font-size: 0.95rem; color: ${b.status === 'Assigned' ? '#2563eb' : (b.status === 'Collected' ? '#166534' : '#d97706')}; font-weight: 800; text-transform: uppercase;">
                        ${b.status}
                    </span>
                </td>
                <td style="padding: 0.85rem 0.9rem; font-size: 0.9rem; font-weight: 600; color: var(--text-secondary);">
                    ${b.location.address || 'Smart City Zone'}
                </td>
                <td style="padding: 0.85rem 0.9rem; text-align: right;">
                    <button class="btn btn-secondary btn-sm" onclick="focusBinOnMap('${b.binId}')" style="margin-right: 4px;">View Map</button>
                    <button class="btn btn-primary btn-sm" onclick="openAssignCleanerModal('${b.binId}')">Assign</button>
                </td>
            </tr>
        `;
    }).join('');
}

window.focusBinOnMap = function(binId) {
    if (binMarkers[binId] && map) {
        const marker = binMarkers[binId];
        map.flyTo(marker.getLatLng(), 17, { animate: true });
        marker.openPopup();
        document.getElementById('bin-map').scrollIntoView({ behavior: 'smooth' });
    }
};

/**
 * 10. Load Campus Segregation Analytics (Feature 5)
 */
async function loadSegregationAnalytics() {
    try {
        const res = await window.api.get('/bins/segregation-analytics');
        if (res && res.data) {
            const data = res.data;
            const overallEl = document.getElementById('seg-overall-score');
            const zonesContainer = document.getElementById('seg-zones-list');

            if (overallEl) overallEl.textContent = `${data.overallScore}%`;

            if (zonesContainer && data.zones) {
                zonesContainer.innerHTML = data.zones.map(z => {
                    const isAlert = z.segregationScore < 60;
                    return `
                        <div class="card card-dark-border" style="padding: 0.85rem 1rem; margin-bottom: 0.65rem; background-color: #ffffff; ${isAlert ? 'border-color: #ef4444; background-color: #fef2f2;' : ''}">
                            <div class="flex-between" style="margin-bottom: 0.35rem;">
                                <strong style="font-size: 0.95rem; color: #0f172a;">${z.zone}</strong>
                                <span class="badge ${z.segregationScore >= 80 ? 'badge-success' : (z.segregationScore >= 60 ? 'badge-warning' : 'badge-admin')}" style="font-size: 0.78rem;">
                                    ${z.segregationScore}% ${isAlert ? '⚠️ ALERT' : '✓'}
                                </span>
                            </div>
                            <div style="font-size: 0.78rem; color: #64748b; margin-bottom: 0.4rem;">${z.quality} • ${z.binsCount} smart bins monitored</div>
                            <div style="display: flex; gap: 0.5rem; font-size: 0.72rem; font-weight: 700; color: #334155;">
                                <span>Plastic: ${z.avgComposition.plastic}%</span>
                                <span>Organic: ${z.avgComposition.organic}%</span>
                                <span>Paper: ${z.avgComposition.paper}%</span>
                                <span>Metal: ${z.avgComposition.metal}%</span>
                            </div>
                        </div>
                    `;
                }).join('');
            }
        }
    } catch (err) {
        console.error('Failed to load segregation analytics:', err);
    }
}

/**
 * 11. Cleaner Assignment Modal
 */
function initCleanerModal() {
    const modal = document.getElementById('cleaner-modal');
    const closeBtn = document.getElementById('close-modal-btn');
    const assignForm = document.getElementById('assign-cleaner-form');

    if (closeBtn && modal) {
        closeBtn.addEventListener('click', () => {
            modal.style.display = 'none';
        });
    }

    if (assignForm) {
        assignForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!selectedBinForAssignment) return;

            const select = document.getElementById('cleaner-select');
            const cleanerEmail = select.value;
            const cleanerName = select.selectedOptions[0].text;
            const cleanerId = select.selectedOptions[0].dataset.id;

            try {
                const res = await window.apiFetch(`/bins/${selectedBinForAssignment}/assign`, {
                    method: 'PATCH',
                    body: JSON.stringify({ cleanerId, cleanerEmail, cleanerName })
                });

                if (res) {
                    if (modal) modal.style.display = 'none';
                    loadAllBins();
                }
            } catch (err) {
                alert(`Assignment failed: ${err.message}`);
            }
        });
    }
}

window.openAssignCleanerModal = function(binId) {
    selectedBinForAssignment = binId;
    const modal = document.getElementById('cleaner-modal');
    const binTitle = document.getElementById('modal-bin-title');
    if (binTitle) binTitle.textContent = `Assign Cleaner to Bin ${binId}`;
    if (modal) modal.style.display = 'flex';
};

/**
 * 12. Update Stats Counter
 */
function updateStatsCounter(bins) {
    const totalEl = document.getElementById('stat-total-bins');
    const criticalEl = document.getElementById('stat-critical-bins');
    const predictedEl = document.getElementById('stat-predicted-bins');
    const pendingEl = document.getElementById('stat-pending-bins');

    if (totalEl) totalEl.textContent = bins.length;
    if (criticalEl) criticalEl.textContent = bins.filter(b => b.wasteCondition === 'Critical' || b.fillPercentage >= 80).length;
    if (predictedEl) predictedEl.textContent = bins.filter(b => b.prediction && b.prediction.isPredictedCritical).length;
    if (pendingEl) pendingEl.textContent = bins.filter(b => b.status === 'Pending').length;
}
