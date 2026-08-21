const Bin = require('../models/Bin');
const routeService = require('../services/routeService');
const { successResponse, errorResponse } = require('../utils/apiResponse');

// Central Depot default location
const DEFAULT_DEPOT = {
    latitude: 20.3510,
    longitude: 85.8140,
    name: 'Central Waste Collection Depot'
};

/**
 * @desc    Calculate road-following route from arbitrary waypoints
 * @route   POST /api/routes/calculate
 * @access  Public / Admin / Cleaner
 */
exports.calculateRoute = async (req, res, next) => {
    try {
        const { startLocation, waypoints, binIds } = req.body;
        const start = startLocation || DEFAULT_DEPOT;

        let stops = waypoints || [];

        // If binIds provided, fetch bins from DB
        if (binIds && binIds.length) {
            const bins = await Bin.find({ binId: { $in: binIds } });
            // Preserve order
            const binMap = new Map(bins.map(b => [b.binId, b]));
            stops = binIds.map(id => binMap.get(id)).filter(Boolean);
        }

        const routeData = await routeService.calculateRoadRoute(start, stops);
        return successResponse(res, 200, 'Road route calculated successfully', routeData);
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Get optimized road route for a specific cleaner
 * @route   GET /api/routes/cleaner/:email
 * @access  Cleaner / Admin
 */
exports.getCleanerRoadRoute = async (req, res, next) => {
    try {
        const cleanerEmail = req.params.email;
        
        // Fetch bins assigned to cleaner that are not yet collected (or all assigned)
        const bins = await Bin.find({
            'assignedCleaner.email': cleanerEmail,
            status: { $in: ['Assigned', 'In Progress'] }
        });

        // Priority sort
        bins.sort((a, b) => {
            const scoreA = (a.fillPercentage || 0) + (a.overflowDetected === 'Yes' ? 50 : 0) + (a.wasteCondition === 'Critical' ? 40 : 0);
            const scoreB = (b.fillPercentage || 0) + (b.overflowDetected === 'Yes' ? 50 : 0) + (b.wasteCondition === 'Critical' ? 40 : 0);
            return scoreB - scoreA;
        });

        const routeData = await routeService.calculateRoadRoute(DEFAULT_DEPOT, bins);

        return successResponse(res, 200, `Road route for ${cleanerEmail}`, {
            cleanerEmail,
            depot: DEFAULT_DEPOT,
            tasks: bins,
            ...routeData
        });
    } catch (error) {
        next(error);
    }
};
