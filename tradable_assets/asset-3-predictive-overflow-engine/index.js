/**
 * ============================================================================
 * PREDICTIVE OVERFLOW VELOCITY ENGINE (ΔFill/Δt) & EXPLAINABLE AI SCORER
 * ============================================================================
 * Calculates hourly fill rate velocity, predicts future critical overflow
 * timestamps, and generates multi-factor Explainable AI priority scores (0-100).
 */
class PredictiveOverflowEngine {
    constructor() {
        this.CRITICAL_THRESHOLD = 80;
    }

    calculatePrediction(history = [], currentFill = 70) {
        if (!history || history.length < 2) {
            const defaultRate = 5.0; // 5% / hour
            const remainingToCritical = Math.max(0, this.CRITICAL_THRESHOLD - currentFill);
            const hoursToCritical = parseFloat((remainingToCritical / defaultRate).toFixed(1));

            return {
                hourlyFillRate: defaultRate,
                hoursToCritical,
                predictedCriticalHours: hoursToCritical,
                isPredictedCritical: currentFill >= 65,
                estimatedOverflowTime: new Date(Date.now() + hoursToCritical * 3600 * 1000),
                hourlyForecast: this.generateHourlyForecast(currentFill, defaultRate)
            };
        }

        const sorted = [...history].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
        const oldest = sorted[0];
        const newest = sorted[sorted.length - 1];

        const timeDiffHours = (new Date(newest.timestamp) - new Date(oldest.timestamp)) / (1000 * 60 * 60);
        const fillDiff = newest.fillPercentage - oldest.fillPercentage;

        let hourlyFillRate = 5.0;
        if (timeDiffHours > 0.1 && fillDiff > 0) {
            hourlyFillRate = parseFloat((fillDiff / timeDiffHours).toFixed(1));
        }

        hourlyFillRate = Math.max(1.0, Math.min(25.0, hourlyFillRate));

        const remainingToCritical = Math.max(0, this.CRITICAL_THRESHOLD - currentFill);
        const hoursToCritical = parseFloat((remainingToCritical / hourlyFillRate).toFixed(1));

        return {
            hourlyFillRate,
            hoursToCritical,
            predictedCriticalHours: hoursToCritical,
            isPredictedCritical: currentFill >= 65 || (hoursToCritical <= 3 && hoursToCritical > 0),
            estimatedOverflowTime: new Date(Date.now() + hoursToCritical * 3600 * 1000),
            hourlyForecast: this.generateHourlyForecast(currentFill, hourlyFillRate)
        };
    }

    generateHourlyForecast(currentFill, rate) {
        return [
            { hour: '1 hour', predictedFill: Math.min(100, Math.round(currentFill + rate * 1)), status: (currentFill + rate * 1) >= 80 ? 'Critical' : 'Normal' },
            { hour: '2 hours', predictedFill: Math.min(100, Math.round(currentFill + rate * 2)), status: (currentFill + rate * 2) >= 80 ? 'Critical' : 'Normal' },
            { hour: '3 hours', predictedFill: Math.min(100, Math.round(currentFill + rate * 3)), status: (currentFill + rate * 3) >= 80 ? 'Critical' : 'Normal' },
            { hour: '4 hours', predictedFill: Math.min(100, Math.round(currentFill + rate * 4)), status: (currentFill + rate * 4) >= 80 ? 'Overflow Risk' : 'Normal' }
        ];
    }

    calculateExplainablePriority(binData, prediction) {
        const fill = binData.fillPercentage || 50;
        const isOverflow = binData.overflowDetected === 'Yes';
        const isCriticalCond = binData.wasteCondition === 'Critical';

        let fillScore = Math.round((fill / 100) * 40);
        let overflowScore = isOverflow ? 25 : 0;
        let waitTimeScore = 10;
        let conditionScore = isCriticalCond ? 10 : 5;
        let predictionScore = (prediction && prediction.isPredictedCritical) ? 15 : 0;

        const priorityScore = Math.min(100, fillScore + overflowScore + waitTimeScore + conditionScore + predictionScore);

        const reasons = [];
        if (fill >= 80) reasons.push(`high fill level (${fill}%) [+${fillScore} pts]`);
        if (isOverflow) reasons.push('active overflow spillage detected [+25 pts]');
        if (prediction && prediction.isPredictedCritical) reasons.push(`predicted critical in ~${prediction.predictedCriticalHours} hrs [+15 pts]`);

        return {
            priorityScore,
            priorityLevel: priorityScore >= 80 ? 'Critical' : (priorityScore >= 50 ? 'High' : 'Normal'),
            explanation: reasons.length ? `Score ${priorityScore}/100 based on: ${reasons.join(', ')}` : `Score ${priorityScore}/100: Routine priority.`
        };
    }
}

module.exports = new PredictiveOverflowEngine();
