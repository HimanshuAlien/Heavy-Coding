/**
 * ==========================================================================
 * PAGE A2 — ADMIN PRIORITY ENGINE & AI EXPLAINABILITY (Feature 4)
 * ==========================================================================
 */

let allRankedBins = [];
let availableCleaners = [];
let selectedBin = null;
let currentFilter = 'all';

document.addEventListener('DOMContentLoaded', () => {
    loadCleaners();
    loadPriorityQueue();
    initAssignmentForm();
    initFilterTabs();
});

/**
 * 1. Load Available Cleaners from MongoDB
 */
async function loadCleaners() {
    try {
        const res = await window.api.get('/bins/cleaners');
        if (res && res.data) {
            availableCleaners = res.data;
            populateCleanerDropdown(availableCleaners);
            const cleanerStat = document.getElementById('stat-cleaners-count');
            if (cleanerStat) cleanerStat.textContent = availableCleaners.length;
        }
    } catch (err) {
        console.error('Failed to load cleaners:', err);
    }
}

function populateCleanerDropdown(cleaners) {
    const select = document.getElementById('cleaner-select');
    if (!select) return;

    if (!cleaners.length) {
        select.innerHTML = '<option value="">No registered cleaners found</option>';
        return;
    }

    select.innerHTML = cleaners.map(c => `
        <option value="${c.email}" data-id="${c._id}" data-name="${c.name}">
            ${c.name} (${c.email}) - ${c.greenPoints || 0} pts
        </option>
    `).join('');
}

/**
 * 2. Load Priority Queue from Backend Rule Engine
 */
async function loadPriorityQueue() {
    try {
        const res = await window.api.get('/bins/priority-queue');
        if (res && res.data) {
            allRankedBins = res.data;
            applyFilter(currentFilter);
            updateSummaryMetrics(allRankedBins);
        }
    } catch (err) {
        console.error('Failed to load priority queue:', err);
    }
}

/**
 * 3. Render Priority Queue Table (Feature 4: Transparent Mathematical Breakdown)
 */
function renderPriorityTable(bins) {
    const tbody = document.getElementById('priority-table-body');
    if (!tbody) return;

    if (!bins.length) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 2.5rem; font-size: 1rem;">No bins matching filter.</td></tr>';
        return;
    }

    tbody.innerHTML = bins.map(b => {
        let priorityBadgeClass = 'badge-success';
        if (b.priorityLevel === 'Critical') priorityBadgeClass = 'badge-admin';
        else if (b.priorityLevel === 'High') priorityBadgeClass = 'badge-warning';
        else if (b.priorityLevel === 'Medium') priorityBadgeClass = 'badge-user';

        const isSelected = selectedBin && selectedBin.binId === b.binId;
        const isAssigned = b.status === 'Assigned' || b.status === 'In Progress' || b.status === 'Collected';
        const isCritical = b.priorityLevel === 'Critical';
        const isPredicted = b.prediction && b.prediction.isPredictedCritical;

        return `
            <tr style="border-bottom: 1.5px solid var(--border); ${isSelected ? 'background-color: #f1f5f9;' : (isCritical ? 'background-color: rgba(254, 226, 226, 0.35);' : (isPredicted ? 'background-color: rgba(254, 243, 199, 0.35);' : ''))}">
                <td style="padding: 0.85rem 0.9rem; font-weight: 900; font-size: 1.05rem; color: #0f172a;">
                    #${b.rank}
                </td>
                <td style="padding: 0.85rem 0.9rem; font-weight: 800; font-size: 1.05rem; color: #0f172a;">
                    ${isCritical ? '<span class="alarm-icon">🚨</span> ' : (isPredicted ? '🟡 ' : '')}${b.binId}
                </td>
                <td style="padding: 0.85rem 0.9rem; font-size: 0.9rem;">
                    <div style="font-weight: 700; color: #0f172a;">${b.location.address || 'Smart City Zone'}</div>
                    <div style="font-size: 0.8rem; color: var(--text-muted);">${b.location.latitude.toFixed(4)}, ${b.location.longitude.toFixed(4)}</div>
                </td>
                <td style="padding: 0.85rem 0.9rem;">
                    <div style="display: flex; align-items: center; gap: 0.5rem;">
                        <span style="font-weight: 900; font-size: 1.1rem; color: ${b.fillPercentage >= 80 ? '#dc2626' : (b.fillPercentage >= 50 ? '#d97706' : '#059669')};">${b.fillPercentage}%</span>
                        <div style="flex: 1; height: 7px; background-color: #e2e8f0; border-radius: 4px; min-width: 50px; overflow: hidden;">
                            <div style="width: ${b.fillPercentage}%; height: 100%; background-color: ${b.fillPercentage >= 80 ? '#dc2626' : (b.fillPercentage >= 50 ? '#d97706' : '#059669')};"></div>
                        </div>
                    </div>
                </td>
                <td style="padding: 0.85rem 0.9rem; font-weight: 700; font-size: 0.95rem;">
                    ${b.wasteCondition}
                    ${isPredicted ? `<div style="font-size: 0.75rem; color: #b45309; font-weight: 800;">🟡 +${b.prediction.hourlyFillRate}%/hr (~${b.prediction.predictedCriticalHours}h)</div>` : ''}
                </td>
                <td style="padding: 0.85rem 0.9rem;">
                    <span class="badge ${priorityBadgeClass}">${b.priorityLevel} (${b.priorityScore} pts)</span>
                </td>
                <td style="padding: 0.85rem 0.9rem;">
                    <span style="font-size: 0.95rem; font-weight: 900; color: ${b.status === 'Assigned' ? '#2563eb' : (b.status === 'Collected' ? '#166534' : '#d97706')}; text-transform: uppercase;">
                        ${b.status}
                    </span>
                    ${b.assignedCleaner && b.assignedCleaner.name ? `<div style="font-size: 0.8rem; color: #1e40af; font-weight: 700; margin-top: 2px;">${b.assignedCleaner.name}</div>` : ''}
                </td>
                <td style="padding: 0.85rem 0.9rem; text-align: right;">
                    <button class="btn ${isAssigned ? 'btn-secondary' : 'btn-primary'} btn-sm" onclick="selectBinForAssignment('${b.binId}')" style="font-weight: 800; padding: 0.4rem 0.85rem;">
                        ${isAssigned ? 'Reassign' : 'Select'}
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

/**
 * 4. Select Bin for Assignment & Render AI Explainability (Feature 4)
 */
window.selectBinForAssignment = function(binId) {
    selectedBin = allRankedBins.find(b => b.binId === binId);
    if (!selectedBin) return;

    renderSelectedBinPanel(selectedBin);
    renderPriorityTable(getActiveFilteredBins());
};

function renderSelectedBinPanel(bin) {
    const panel = document.getElementById('selected-bin-panel');
    const placeholder = document.getElementById('assignment-placeholder');
    if (!panel || !placeholder) return;

    placeholder.style.display = 'none';
    panel.style.display = 'block';

    document.getElementById('sel-bin-id').textContent = bin.binId;
    document.getElementById('sel-waste-type').textContent = bin.wasteType;
    document.getElementById('sel-fill').textContent = `${bin.fillPercentage}%`;
    document.getElementById('sel-condition').textContent = bin.wasteCondition;
    document.getElementById('sel-overflow').textContent = bin.overflowDetected;
    document.getElementById('sel-score').textContent = `${bin.priorityScore} pts (${bin.priorityLevel})`;
    document.getElementById('sel-address').textContent = bin.location.address || 'Smart City Zone';
    document.getElementById('sel-status').textContent = bin.status;

    // Feature 4: Score Breakdown Tags & AI Natural Language Explanation
    const sb = bin.scoreBreakdown || { fillScore: 25, overflowScore: 0, waitTimeScore: 6, conditionScore: 0, predictionScore: 0 };
    const formulaEl = document.getElementById('sel-score-formula');
    if (formulaEl) {
        formulaEl.innerHTML = `
            <span style="background: #e2e8f0; padding: 2px 6px; border-radius: 4px;">Fill: +${sb.fillScore}</span>
            <span style="background: #e2e8f0; padding: 2px 6px; border-radius: 4px;">Overflow: +${sb.overflowScore}</span>
            <span style="background: #e2e8f0; padding: 2px 6px; border-radius: 4px;">Wait: +${sb.waitTimeScore}</span>
            <span style="background: #e2e8f0; padding: 2px 6px; border-radius: 4px;">Cond: +${sb.conditionScore}</span>
            ${sb.predictionScore ? `<span style="background: #fef3c7; color: #92400e; padding: 2px 6px; border-radius: 4px; font-weight: 800;">Pred: +${sb.predictionScore}</span>` : ''}
        `;
    }

    const explainTextEl = document.getElementById('sel-explanation-text');
    if (explainTextEl) {
        explainTextEl.textContent = bin.explanation || 'Calculated via rule-based priority engine.';
    }

    // Optional image thumbnail
    const imgEl = document.getElementById('sel-bin-image');
    if (imgEl && bin.imageUrl) {
        imgEl.src = bin.imageUrl;
        imgEl.style.display = 'block';
    }

    // Current Assigned Cleaner if any
    const currCleanerDiv = document.getElementById('current-cleaner-info');
    if (currCleanerDiv) {
        if (bin.assignedCleaner && bin.assignedCleaner.name) {
            currCleanerDiv.style.display = 'block';
            document.getElementById('curr-cleaner-name').textContent = `${bin.assignedCleaner.name} (${bin.assignedCleaner.email})`;
        } else {
            currCleanerDiv.style.display = 'none';
        }
    }
}

/**
 * 5. Handle Assignment Form Submit
 */
function initAssignmentForm() {
    const form = document.getElementById('assignment-form');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!selectedBin) {
            alert('Please select a bin from the priority queue');
            return;
        }

        const select = document.getElementById('cleaner-select');
        const selectedOpt = select.selectedOptions[0];
        if (!selectedOpt) return;

        const cleanerEmail = selectedOpt.value;
        const cleanerName = selectedOpt.dataset.name || selectedOpt.text;
        const cleanerId = selectedOpt.dataset.id;
        const submitBtn = document.getElementById('btn-assign-submit');

        try {
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Assigning...';
            }

            const res = await window.apiFetch(`/bins/${selectedBin.binId}/assign`, {
                method: 'PATCH',
                body: JSON.stringify({ cleanerId, cleanerName, cleanerEmail })
            });

            if (res && res.data) {
                alert(`Bin ${selectedBin.binId} successfully assigned to ${cleanerName}!`);
                await loadPriorityQueue();
                selectBinForAssignment(selectedBin.binId);
            }
        } catch (err) {
            alert(`Assignment failed: ${err.message}`);
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = 'Assign Cleaner to Task';
            }
        }
    });
}

/**
 * 6. Filter Tabs (Includes Predicted Critical)
 */
function initFilterTabs() {
    const tabs = document.querySelectorAll('.filter-tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            currentFilter = tab.dataset.filter;
            renderPriorityTable(getActiveFilteredBins());
        });
    });
}

function applyFilter(filter) {
    currentFilter = filter;
    renderPriorityTable(getActiveFilteredBins());
}

function getActiveFilteredBins() {
    if (currentFilter === 'pending') {
        return allRankedBins.filter(b => b.status === 'Pending');
    } else if (currentFilter === 'critical') {
        return allRankedBins.filter(b => b.priorityLevel === 'Critical');
    } else if (currentFilter === 'predicted') {
        return allRankedBins.filter(b => b.prediction && b.prediction.isPredictedCritical);
    } else if (currentFilter === 'assigned') {
        return allRankedBins.filter(b => b.status === 'Assigned' || b.status === 'In Progress');
    }
    return allRankedBins;
}

/**
 * 7. Summary Metrics
 */
function updateSummaryMetrics(bins) {
    const pendingCount = bins.filter(b => b.status === 'Pending').length;
    const criticalCount = bins.filter(b => b.priorityLevel === 'Critical').length;
    const predictedCount = bins.filter(b => b.prediction && b.prediction.isPredictedCritical).length;
    const assignedCount = bins.filter(b => b.status === 'Assigned').length;

    const elPending = document.getElementById('metric-pending');
    const elCritical = document.getElementById('metric-critical');
    const elPredicted = document.getElementById('metric-predicted');
    const elAssigned = document.getElementById('metric-assigned');

    if (elPending) elPending.textContent = pendingCount;
    if (elCritical) elCritical.textContent = criticalCount;
    if (elPredicted) elPredicted.textContent = predictedCount;
    if (elAssigned) elAssigned.textContent = assignedCount;
}

/**
 * 8. Open Maintenance & Damage Cases (Broken / Missing / Citizen Cleaning Calls)
 */
async function loadMaintenanceCases() {
    try {
        const res = await window.api.get('/bins/maintenance-cases');
        if (res && res.data) {
            renderMaintenanceCases(res.data.cases || []);
        }
    } catch (err) {
        console.error('Failed to load maintenance cases:', err);
    }
}

function renderMaintenanceCases(cases) {
    const tbody = document.getElementById('maintenance-cases-tbody');
    const badge = document.getElementById('maintenance-badge-count');
    if (!tbody) return;

    if (badge) badge.textContent = `${cases.length} Active Cases`;

    if (!cases.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 1.5rem; color: #166534; font-weight: 700; background: #f0fdf4;">
                    ✓ No open maintenance tickets. All campus smart bins are fully operational!
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = cases.map(c => {
        let typeBadge = 'badge-danger';
        if (c.issueType === 'Missing') typeBadge = 'badge-admin';
        else if (c.type.includes('Cleaning')) typeBadge = 'badge-warning';

        return `
            <tr>
                <td><strong style="color: #0f172a;">${c.caseId}</strong></td>
                <td><strong style="font-size: 1rem;">${c.binId}</strong></td>
                <td>
                    <span class="badge ${typeBadge}" style="font-size: 0.72rem; font-weight: 800;">
                        ${c.issueType}
                    </span>
                </td>
                <td style="max-width: 250px; font-size: 0.85rem; color: #334155;">
                    ${c.description}
                </td>
                <td style="font-size: 0.8rem; color: #64748b;">
                    ${c.location?.address || 'Central Campus'}
                </td>
                <td style="font-size: 0.8rem;">
                    <strong>${c.reportedBy || 'Citizen'}</strong>
                </td>
                <td>
                    <button onclick="resolveMaintenanceCase('${c.binId}')" class="btn btn-sm btn-primary" style="background-color: #059669; border-color: #059669; font-weight: 800; font-size: 0.75rem; padding: 0.35rem 0.7rem;">
                        ✓ Resolve &amp; Restore
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

window.resolveMaintenanceCase = async function(binId) {
    if (!confirm(`Mark maintenance case for Bin ${binId} as resolved and restore to Operational?`)) return;

    try {
        const res = await window.api.patch(`/bins/${binId}/resolve-maintenance`, {
            resolutionType: 'repaired',
            notes: 'Repaired and restored to active service'
        });

        if (res && res.success) {
            alert(`✅ Maintenance ticket for Bin ${binId} resolved! Bin restored to Operational.`);
            loadMaintenanceCases();
            loadPriorityQueue();
        }
    } catch (err) {
        alert(`Failed to resolve case: ${err.message}`);
    }
};

// Also load maintenance cases on init
document.addEventListener('DOMContentLoaded', () => {
    loadMaintenanceCases();
});

