/**
 * ==========================================================================
 * PREDICTION SERVICE (Predictive Overflow Intelligence Engine)
 * Analyzes MongoDB historical observations to calculate fill accumulation
 * rate and predict upcoming critical overflow events.
 * ==========================================================================
 */

/**
 * Calculate predictive metrics and hourly forecast for a smart bin
 * @param {Object} bin - Mongoose Bin document or plain object
 * @returns {Object} Structured prediction object
 */
exports.calculateBinPrediction = (bin) => {
    const currentFill = Number(bin.fillPercentage) || 0;
    const history = bin.fillHistory && bin.fillHistory.length ? bin.fillHistory : [];

    let hourlyRate = 6.5; // Default campus average rate (% per hour)

    // Calculate empirical fill rate from history if at least 2 observations exist
    if (history.length >= 2) {
        const sortedHistory = [...history].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
        const first = sortedHistory[0];
        const last = sortedHistory[sortedHistory.length - 1];

        const timeDiffHours = (new Date(last.timestamp) - new Date(first.timestamp)) / (1000 * 60 * 60);
        const fillDiff = last.fillPercentage - first.fillPercentage;

        if (timeDiffHours > 0.2 && fillDiff > 0) {
            hourlyRate = Math.min(25, Math.max(2, parseFloat((fillDiff / timeDiffHours).toFixed(1))));
        }
    } else {
        // Deterministic rate based on waste type & zone if history is sparse
        if (bin.wasteType === 'Organic' || (bin.location && bin.location.address && bin.location.address.includes('Food Court'))) {
            hourlyRate = 8.5; // Cafeteria / Food rush
        } else if (bin.wasteType === 'Plastic') {
            hourlyRate = 7.0;
        } else if (bin.wasteType === 'Paper') {
            hourlyRate = 4.5;
        } else {
            hourlyRate = 5.5;
        }
    }

    // Generate 4-hour forward forecast
    const forecast = [];
    let hoursUntilCritical = 0;
    let isPredictedCritical = false;

    for (let h = 1; h <= 4; h++) {
        const projectedFill = Math.min(100, Math.round(currentFill + (hourlyRate * h)));
        let risk = 'Normal';
        if (projectedFill >= 95) {
            risk = 'Overflow Risk';
        } else if (projectedFill >= 85) {
            risk = 'Critical ⚠️';
        } else if (projectedFill >= 70) {
            risk = 'Needs Collection';
        }

        forecast.push({
            hour: h,
            fillPercentage: projectedFill,
            risk
        });

        if (!hoursUntilCritical && projectedFill >= 88) {
            hoursUntilCritical = h;
        }
    }

    // Flag as "Predicted Critical" if not already critical (current < 80%) but will reach critical in <= 4 hours
    if (currentFill < 80 && currentFill >= 55 && hoursUntilCritical > 0 && hoursUntilCritical <= 4) {
        isPredictedCritical = true;
    }

    let recommendation = 'Standard routine monitoring.';
    if (bin.wasteCondition === 'Critical' || currentFill >= 85 || bin.overflowDetected === 'Yes') {
        recommendation = '🚨 IMMEDIATE ACTION REQUIRED: Bin is currently critical / overflowing.';
    } else if (isPredictedCritical) {
        recommendation = `🟡 PREDICTIVE ALERT: Projected to reach critical capacity in ~${hoursUntilCritical} hours (+${hourlyRate}%/hr). Include in upcoming route.`;
    } else if (currentFill >= 65) {
        recommendation = 'Monitor fill trend. Schedule for next planned collection cycle.';
    }

    return {
        hourlyFillRate: hourlyRate,
        predictedCriticalHours: hoursUntilCritical || (currentFill >= 85 ? 0 : 5),
        isPredictedCritical,
        forecast,
        recommendation,
        lastCalculatedAt: new Date()
    };
};
