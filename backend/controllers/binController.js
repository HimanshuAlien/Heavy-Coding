const mongoose = require('mongoose');
const Bin = require('../models/Bin');
const User = require('../models/User');
const geminiService = require('../services/geminiService');
const predictionService = require('../services/predictionService');
const { successResponse, errorResponse } = require('../utils/apiResponse');

/**
 * Safe helper to query bin by MongoDB _id or custom binId (e.g. B101)
 */
const findBinByIdOrBinId = (id) => {
    if (!id) return null;
    const isObjectId = mongoose.Types.ObjectId.isValid(id);
    return Bin.findOne(isObjectId ? { _id: id } : { binId: id.toUpperCase() });
};

/**
 * Haversine formula to compute distance in kilometers between two GPS coordinates
 */
const calculateHaversineDistanceKm = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Earth radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return parseFloat((R * c).toFixed(3));
};

/**
 * Helper to compute transparent 0–100 mathematical score and natural language explanation
 */
const calculateExplainablePriority = (bin, prediction) => {
    const fill = Number(bin.fillPercentage) || 0;
    const isOverflow = bin.overflowDetected === 'Yes';
    const isCriticalCondition = bin.wasteCondition === 'Critical';
    const ageHours = (Date.now() - new Date(bin.createdAt).getTime()) / (1000 * 60 * 60);

    // 1. Transparent Mathematical Rules
    let fillScore = 5;
    if (fill >= 90) fillScore = 40;
    else if (fill >= 70) fillScore = 25;
    else if (fill >= 50) fillScore = 15;

    const overflowScore = isOverflow ? 30 : 0;
    const waitTimeScore = ageHours >= 2 ? 12 : (ageHours >= 1 ? 6 : 2);
    const conditionScore = isCriticalCondition ? 10 : 0;
    const predictionScore = (prediction && prediction.isPredictedCritical) ? 15 : 0;

    const rawTotal = fillScore + overflowScore + waitTimeScore + conditionScore + predictionScore;
    const priorityScore = Math.min(100, rawTotal);

    // Categorization
    let priorityLevel = 'Low';
    if (priorityScore >= 80 || fill >= 90 || isOverflow) {
        priorityLevel = 'Critical';
    } else if (priorityScore >= 60 || fill >= 70) {
        priorityLevel = 'High';
    } else if (priorityScore >= 35 || fill >= 45) {
        priorityLevel = 'Medium';
    }

    // 2. Natural Language Explainability
    const reasons = [];
    if (fill >= 90) reasons.push(`high fill level of ${fill}% (+40 pts)`);
    else if (fill >= 70) reasons.push(`elevated fill level of ${fill}% (+25 pts)`);

    if (isOverflow) reasons.push('active waste spillage/overflow detected (+30 pts)');
    if (ageHours >= 1) reasons.push(`waiting uncollected for ${ageHours.toFixed(1)} hrs (+${waitTimeScore} pts)`);
    if (isCriticalCondition) reasons.push('waste condition classified as critical (+10 pts)');
    if (prediction && prediction.isPredictedCritical) reasons.push(`predicted critical in ~${prediction.predictedCriticalHours} hrs (+15 pts)`);

    const explanation = reasons.length 
        ? `Scored ${priorityScore}/100 (${priorityLevel}) based on: ${reasons.join(', ')}.`
        : `Scored ${priorityScore}/100 (${priorityLevel}): Normal routine collection priority.`;

    return {
        priorityScore,
        priorityLevel,
        scoreBreakdown: {
            fillScore,
            overflowScore,
            waitTimeScore,
            conditionScore,
            predictionScore
        },
        explanation
    };
};

/**
 * @desc    Analyze uploaded bin image with Gemini Flash and save smart bin report
 * @route   POST /api/bins/analyze
 * @access  Public (or Authenticated)
 */
exports.analyzeAndCreateBin = async (req, res, next) => {
    try {
        let { latitude, longitude, address, zone, imageBase64, reportedByName, reportedByEmail, segregationSurvey } = req.body;

        if (typeof segregationSurvey === 'string') {
            try {
                segregationSurvey = JSON.parse(segregationSurvey);
            } catch (e) {
                segregationSurvey = null;
            }
        }

        let base64Data = imageBase64;
        let mimeType = 'image/jpeg';

        if (req.file) {
            base64Data = req.file.buffer.toString('base64');
            mimeType = req.file.mimetype || 'image/jpeg';
        }

        if (!base64Data) {
            return errorResponse(res, 400, 'Please provide an image of the waste bin');
        }

        const lat = parseFloat(latitude) || 20.3537;
        const lng = parseFloat(longitude) || 85.8170;

        console.log(`[Bin Controller] Analyzing bin image for location (${lat}, ${lng}) with Multimodal Survey...`);
        const aiAnalysis = await geminiService.analyzeBinImage({ base64Data, mimeType, segregationSurvey });

        // AI Validation: Reject fake/unrelated images!
        if (aiAnalysis && aiAnalysis.isValidWasteImage === false) {
            console.log(`[Bin Controller] ❌ Rejected fake/invalid image: ${aiAnalysis.rejectionReason}`);
            return errorResponse(res, 400, aiAnalysis.rejectionReason || 'Uploaded image is not recognized as a waste bin or garbage site. Please upload a clear photo of waste.');
        }

        const totalBins = await Bin.countDocuments();
        const nextIdNumber = 101 + totalBins;
        const binId = `B${nextIdNumber}`;

        const imageUrl = base64Data.startsWith('data:') 
            ? base64Data 
            : `data:${mimeType};base64,${base64Data}`;

        const reporter = {
            userId: req.user ? req.user._id : null,
            name: req.user ? req.user.name : (reportedByName || 'Smart Citizen'),
            email: req.user ? req.user.email : (reportedByEmail || 'citizen@smartcity.org')
        };

        const initialHistory = [
            {
                timestamp: new Date(Date.now() - 3 * 3600 * 1000),
                fillPercentage: Math.max(15, aiAnalysis.fillPercentage - 24),
                wasteCondition: 'Normal',
                overflowDetected: 'No'
            },
            {
                timestamp: new Date(Date.now() - 1.5 * 3600 * 1000),
                fillPercentage: Math.max(25, aiAnalysis.fillPercentage - 12),
                wasteCondition: 'Needs Collection',
                overflowDetected: 'No'
            },
            {
                timestamp: new Date(),
                fillPercentage: aiAnalysis.fillPercentage,
                wasteCondition: aiAnalysis.wasteCondition,
                overflowDetected: aiAnalysis.overflowDetected
            }
        ];

        const newBin = await Bin.create({
            binId,
            wasteType: aiAnalysis.wasteType,
            fillPercentage: aiAnalysis.fillPercentage,
            overflowDetected: aiAnalysis.overflowDetected,
            wasteCondition: aiAnalysis.wasteCondition,
            description: aiAnalysis.description,
            wasteComposition: aiAnalysis.wasteComposition,
            segregationScore: aiAnalysis.segregationScore,
            segregationIssue: aiAnalysis.segregationIssue,
            citizenSurvey: segregationSurvey || {},
            location: {
                latitude: lat,
                longitude: lng,
                address: address || `Sector ${Math.floor(Math.random() * 20) + 1}, Smart City Zone`,
                zone: zone || 'Central Campus'
            },
            imageUrl,
            fillHistory: initialHistory,
            reportedBy: reporter,
            status: 'Pending'
        });

        // Compute predictive intelligence & priority
        const prediction = predictionService.calculateBinPrediction(newBin);
        newBin.prediction = prediction;
        await newBin.save();

        const explainablePriority = calculateExplainablePriority(newBin, prediction);

        // Award citizen +10 Green Points per verified dustbin report
        let userPoints = 100;
        try {
            const citizenUser = await User.findOne({
                $or: [
                    { _id: req.user ? req.user._id : null },
                    { email: reporter.email }
                ]
            });
            if (citizenUser) {
                citizenUser.greenPoints = (citizenUser.greenPoints || 0) + 10;
                citizenUser.reportsCount = (citizenUser.reportsCount || 0) + 1;
                await citizenUser.save();
                userPoints = citizenUser.greenPoints;
                console.log(`[Gamification] 🌱 Citizen ${citizenUser.name} awarded +10 Green Points! (Total: ${userPoints} pts)`);
            }
        } catch (uErr) {
            console.warn('[Gamification Warning] Could not increment user points:', uErr.message);
        }

        console.log(`[Bin Controller] ✅ Smart Bin ${binId} created and saved in MongoDB!`);

        return successResponse(res, 201, 'Smart Bin analyzed and recorded successfully', {
            ...newBin.toObject(),
            ...explainablePriority,
            pointsEarned: 10,
            citizenPoints: userPoints
        });
    } catch (error) {
        console.error('[Bin Controller Error]', error);
        return errorResponse(res, 500, error.message);
    }
};

/**
 * @desc    Get Citizen Green Points Leaderboard
 * @route   GET /api/bins/citizen-leaderboard
 * @access  Public / Citizen
 */
exports.getCitizenLeaderboard = async (req, res, next) => {
    try {
        const citizens = await User.find({ role: 'user' }, 'name email greenPoints reportsCount createdAt')
            .sort({ greenPoints: -1 });

        const rankedLeaderboard = citizens.map((citizen, index) => {
            let badge = '';
            if (index === 0) badge = '🥇 1st Place (Weekly Winner 🎁)';
            else if (index === 1) badge = '🥈 2nd Place';
            else if (index === 2) badge = '🥉 3rd Place';
            else badge = `#${index + 1} Contributor`;

            return {
                rank: index + 1,
                name: citizen.name,
                email: citizen.email,
                greenPoints: citizen.greenPoints || 0,
                reportsCount: citizen.reportsCount || Math.floor((citizen.greenPoints || 0) / 10),
                badge,
                isWeeklyWinner: index === 0
            };
        });

        return successResponse(res, 200, 'Citizen leaderboard fetched successfully', {
            weeklyPrize: 'Campus Eco-Kit & Green Cafeteria Voucher (₹500)',
            leaderboard: rankedLeaderboard
        });
    } catch (error) {
        console.error('[Citizen Leaderboard Error]:', error);
        return errorResponse(res, 500, error.message);
    }
};

/**
 * @desc    Get all smart bins with real-time predictions & priority
 * @route   GET /api/bins
 * @access  Public
 */
exports.getAllBins = async (req, res, next) => {
    try {
        const { status, condition, wasteType, email, cleanerEmail } = req.query;
        const filter = {};

        if (status) filter.status = status;
        if (condition) filter.wasteCondition = condition;
        if (wasteType) filter.wasteType = wasteType;
        if (email) filter['reportedBy.email'] = email;
        if (cleanerEmail) filter['assignedCleaner.email'] = cleanerEmail;

        const bins = await Bin.find(filter).sort({ createdAt: -1 });

        // Augment with prediction and explainable priority
        const augmentedBins = bins.map(bin => {
            const prediction = predictionService.calculateBinPrediction(bin);
            const priorityData = calculateExplainablePriority(bin, prediction);
            return {
                ...bin.toObject(),
                prediction,
                ...priorityData
            };
        });

        return successResponse(res, 200, 'Bins fetched successfully', augmentedBins);
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Get single bin details with full prediction & explainability
 * @route   GET /api/bins/:id
 * @access  Public
 */
exports.getBinById = async (req, res, next) => {
    try {
        const bin = await findBinByIdOrBinId(req.params.id);

        if (!bin) {
            return errorResponse(res, 404, 'Smart Bin not found');
        }

        const prediction = predictionService.calculateBinPrediction(bin);
        const priorityData = calculateExplainablePriority(bin, prediction);

        return successResponse(res, 200, 'Bin details fetched', {
            ...bin.toObject(),
            prediction,
            ...priorityData
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Assign a cleaner to a smart bin
 * @route   PATCH /api/bins/:id/assign
 * @access  Admin
 */
exports.assignCleaner = async (req, res, next) => {
    try {
        const { cleanerId, cleanerName, cleanerEmail } = req.body;

        const bin = await findBinByIdOrBinId(req.params.id);

        if (!bin) {
            return errorResponse(res, 404, 'Smart Bin not found');
        }

        bin.assignedCleaner = {
            cleanerId: cleanerId || null,
            name: cleanerName || 'Assigned Cleaner',
            email: cleanerEmail || '',
            assignedAt: new Date()
        };
        bin.status = 'Assigned';

        await bin.save();
        console.log(`[Bin Controller] 🧹 Bin ${bin.binId} assigned to ${cleanerName}`);

        return successResponse(res, 200, `Bin ${bin.binId} assigned to ${cleanerName}`, bin);
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Update collection status of a bin
 * @route   PATCH /api/bins/:id/status
 * @access  Cleaner / Admin
 */
exports.updateBinStatus = async (req, res, next) => {
    try {
        const { status } = req.body;
        const validStatuses = ['Pending', 'Assigned', 'In Progress', 'Collected'];

        if (!validStatuses.includes(status)) {
            return errorResponse(res, 400, 'Invalid status provided');
        }

        const bin = await findBinByIdOrBinId(req.params.id);

        if (!bin) {
            return errorResponse(res, 404, 'Smart Bin not found');
        }

        bin.status = status;

        if (status === 'Collected') {
            bin.fillPercentage = 0;
            bin.overflowDetected = 'No';
            bin.wasteCondition = 'Normal';
            bin.fillHistory.push({
                timestamp: new Date(),
                fillPercentage: 0,
                wasteCondition: 'Normal',
                overflowDetected: 'No'
            });
        }

        await bin.save();

        return successResponse(res, 200, `Bin ${bin.binId} status updated to ${status}`, bin);
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Get priority-ranked collection queue with AI Explainability
 * @route   GET /api/bins/priority-queue
 * @access  Admin / Cleaner
 */
exports.getPriorityQueue = async (req, res, next) => {
    try {
        const { status, cleanerEmail, predictedOnly } = req.query;
        const filter = {};
        if (status) filter.status = status;
        if (cleanerEmail) filter['assignedCleaner.email'] = cleanerEmail;

        const bins = await Bin.find(filter);

        // Compute predictive metrics and transparent scoring for each bin
        const scoredBins = bins.map(bin => {
            const prediction = predictionService.calculateBinPrediction(bin);
            const priorityData = calculateExplainablePriority(bin, prediction);

            return {
                ...bin.toObject(),
                prediction,
                ...priorityData
            };
        });

        // Filter for predicted critical only if requested
        let filteredBins = scoredBins;
        if (predictedOnly === 'true') {
            filteredBins = scoredBins.filter(b => b.prediction && b.prediction.isPredictedCritical);
        }

        // Sort descending by priorityScore
        filteredBins.sort((a, b) => b.priorityScore - a.priorityScore);

        // Assign Rank
        const rankedBins = filteredBins.map((b, index) => ({
            rank: index + 1,
            ...b
        }));

        return successResponse(res, 200, 'Priority queue generated successfully', rankedBins);
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Get Campus-Wide & Zone Waste Segregation Analytics
 * @route   GET /api/bins/segregation-analytics
 * @access  Public / Admin
 */
exports.getSegregationAnalytics = async (req, res, next) => {
    try {
        const bins = await Bin.find({});
        if (!bins.length) {
            return successResponse(res, 200, 'No bins for analytics', { overallScore: 75, zones: [] });
        }

        const totalScore = bins.reduce((sum, b) => sum + (b.segregationScore || 70), 0);
        const overallScore = Math.round(totalScore / bins.length);

        // Aggregate by Zone / Landmark
        const zoneMap = {};
        bins.forEach(b => {
            const zoneName = b.location.address || 'Central Zone';
            if (!zoneMap[zoneName]) {
                zoneMap[zoneName] = { name: zoneName, scores: [], binsCount: 0, composition: { plastic: 0, organic: 0, paper: 0, metal: 0 } };
            }
            zoneMap[zoneName].scores.push(b.segregationScore || 70);
            zoneMap[zoneName].binsCount++;

            if (b.wasteComposition) {
                zoneMap[zoneName].composition.plastic += (b.wasteComposition.plastic || 0);
                zoneMap[zoneName].composition.organic += (b.wasteComposition.organic || 0);
                zoneMap[zoneName].composition.paper += (b.wasteComposition.paper || 0);
                zoneMap[zoneName].composition.metal += (b.wasteComposition.metal || 0);
            }
        });

        const zones = Object.values(zoneMap).map(z => {
            const avgScore = Math.round(z.scores.reduce((a, b) => a + b, 0) / z.scores.length);
            const count = Math.max(1, z.binsCount);
            return {
                zone: z.name,
                segregationScore: avgScore,
                binsCount: z.binsCount,
                quality: avgScore >= 80 ? 'Good' : (avgScore >= 60 ? 'Moderate' : 'Poor (Critical Alert)'),
                avgComposition: {
                    plastic: Math.round(z.composition.plastic / count),
                    organic: Math.round(z.composition.organic / count),
                    paper: Math.round(z.composition.paper / count),
                    metal: Math.round(z.composition.metal / count)
                }
            };
        });

        return successResponse(res, 200, 'Campus segregation analytics', {
            overallScore,
            totalBins: bins.length,
            zones
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Get all available cleaners
 * @route   GET /api/bins/cleaners
 * @access  Public / Admin
 */
exports.getCleaners = async (req, res, next) => {
    try {
        const cleaners = await User.find({ role: 'cleaner' }, 'name email role greenPoints collectionsCount emergencyCollectionsCount predictedOverflowsPreventedCount createdAt');
        return successResponse(res, 200, 'Cleaners fetched successfully', cleaners);
    } catch (error) {
        next(error);
    }
};



/**
 * @desc    Get nearby unassigned/critical bins for live cleaner proximity radar
 * @route   GET /api/bins/nearby-unassigned
 * @access  Public / Cleaner
 */
exports.getNearbyUnassignedBins = async (req, res, next) => {
    try {
        const { latitude, longitude, maxDistanceKm = 1.5, cleanerEmail } = req.query;

        const currentLat = parseFloat(latitude) || 20.3510;
        const currentLng = parseFloat(longitude) || 85.8140;
        const maxDist = parseFloat(maxDistanceKm) || 1.5;

        // Find bins that are either Unassigned Pending, OR already assigned to this cleaner
        const allBins = await Bin.find({
            $or: [
                { status: 'Pending' },
                { 'assignedTo.email': cleanerEmail }
            ]
        });

        const nearbyCandidates = [];

        for (const bin of allBins) {
            if (!bin.location || !bin.location.latitude || !bin.location.longitude) continue;

            const dist = calculateHaversineDistanceKm(
                currentLat,
                currentLng,
                bin.location.latitude,
                bin.location.longitude
            );

            // If within proximity radius
            if (dist <= maxDist) {
                const prediction = predictionService.calculateBinPrediction(bin);
                const priorityData = calculateExplainablePriority(bin, prediction);

                const isCritical = bin.wasteCondition === 'Critical' || bin.fillPercentage >= 80 || bin.overflowDetected === 'Yes';
                const isPredictedCritical = prediction && prediction.isPredictedCritical;

                // Priority incentive
                let bonusPoints = 20;
                if (isCritical) bonusPoints = 50;
                else if (isPredictedCritical) bonusPoints = 40;

                nearbyCandidates.push({
                    ...bin.toObject(),
                    prediction,
                    ...priorityData,
                    distanceKm: dist,
                    distanceMeters: Math.round(dist * 1000),
                    bonusPoints,
                    isCritical,
                    isPredictedCritical,
                    canAutoClaim: bin.status === 'Pending'
                });
            }
        }

        // Sort by distance ascending (closest first)
        nearbyCandidates.sort((a, b) => a.distanceKm - b.distanceKm);

        return successResponse(res, 200, 'Nearby bins scanned successfully', {
            cleanerLocation: { latitude: currentLat, longitude: currentLng },
            searchRadiusKm: maxDist,
            totalFound: nearbyCandidates.length,
            bins: nearbyCandidates
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Auto-claim an on-the-way bin directly by cleaner without waiting for Admin
 * @route   POST /api/bins/:id/auto-claim
 * @access  Cleaner / Public
 */
exports.autoClaimBin = async (req, res, next) => {
    try {
        const { cleanerEmail, cleanerName } = req.body;
        const bin = await findBinByIdOrBinId(req.params.id);

        if (!bin) {
            return errorResponse(res, 404, 'Smart Bin not found');
        }

        const isCritical = bin.wasteCondition === 'Critical' || bin.fillPercentage >= 80 || bin.overflowDetected === 'Yes';
        const pointsBonus = isCritical ? 50 : 30;

        // Auto assign to cleaner
        bin.assignedCleaner = {
            name: cleanerName || 'Rahul Sharma (Lead Cleaner)',
            email: cleanerEmail || 'cleaner@gmail.com',
            assignedAt: new Date(),
            autoClaimed: true
        };
        bin.status = 'In Progress';
        await bin.save();

        // Award Green Points to Cleaner
        const cleaner = await User.findOne({ email: cleanerEmail || 'cleaner@gmail.com' });
        if (cleaner) {
            cleaner.greenPoints = (cleaner.greenPoints || 0) + pointsBonus;
            if (isCritical) {
                cleaner.emergencyCollectionsCount = (cleaner.emergencyCollectionsCount || 0) + 1;
            }
            await cleaner.save();
        }

        console.log(`[Auto Claim] ⚡ Bin ${bin.binId} auto-claimed by ${cleanerName || cleanerEmail} without admin delay (+${pointsBonus} pts)!`);

        return successResponse(res, 200, `Bin ${bin.binId} auto-claimed on your route (+${pointsBonus} Green Points)!`, {
            bin,
            pointsBonus,
            cleanerPoints: cleaner ? cleaner.greenPoints : 450
        });
    } catch (error) {
        console.error('[Auto Claim Error]:', error);
        return errorResponse(res, 500, error.message);
    }
};

/**
 * @desc    Request urgent cleaning for a bin (300m range rule)
 * @route   POST /api/bins/:id/request-cleaning
 * @access  Public / Citizen
 */
exports.requestCleaning = async (req, res, next) => {
    try {
        const { userLatitude, userLongitude, reporterEmail, reporterName, ignoreRange = false } = req.body;
        const bin = await findBinByIdOrBinId(req.params.id);

        if (!bin) {
            return errorResponse(res, 404, 'Smart Bin not found');
        }

        // Distance validation: must be within 300 meters (0.3 km)
        if (!ignoreRange && userLatitude && userLongitude && bin.location && bin.location.latitude && bin.location.longitude) {
            const distKm = calculateHaversineDistanceKm(
                parseFloat(userLatitude),
                parseFloat(userLongitude),
                bin.location.latitude,
                bin.location.longitude
            );

            if (distKm > 0.3) {
                return errorResponse(res, 400, `You are ${(distKm * 1000).toFixed(0)}m away. Cleaning requests require being within 300m on-site.`);
            }
        }

        bin.cleaningRequested = {
            isRequested: true,
            requestedAt: new Date(),
            requestedBy: reporterEmail || 'Citizen',
            count: (bin.cleaningRequested?.count || 0) + 1
        };

        if (bin.status === 'Collected') {
            bin.status = 'Pending';
        }

        await bin.save();

        console.log(`[Cleaning Request] 🧹 Urgent cleaning requested for Bin ${bin.binId} by ${reporterEmail || 'Citizen'}`);

        return successResponse(res, 200, `Urgent cleaning requested for Bin ${bin.binId}! Dispatched to cleaner queue.`, bin);
    } catch (error) {
        console.error('[Cleaning Request Error]:', error);
        return errorResponse(res, 500, error.message);
    }
};

/**
 * @desc    Report dustbin broken, missing, or damaged (300m range rule)
 * @route   POST /api/bins/:id/report-damage
 * @access  Public / Citizen
 */
exports.reportDamage = async (req, res, next) => {
    try {
        const { issueType = 'Broken', description = '', userLatitude, userLongitude, reporterEmail, reporterName, ignoreRange = false } = req.body;
        const bin = await findBinByIdOrBinId(req.params.id);

        if (!bin) {
            return errorResponse(res, 404, 'Smart Bin not found');
        }

        // Range validation: 300 meters
        if (!ignoreRange && userLatitude && userLongitude && bin.location && bin.location.latitude && bin.location.longitude) {
            const distKm = calculateHaversineDistanceKm(
                parseFloat(userLatitude),
                parseFloat(userLongitude),
                bin.location.latitude,
                bin.location.longitude
            );

            if (distKm > 0.3) {
                return errorResponse(res, 400, `You are ${(distKm * 1000).toFixed(0)}m away. On-site damage reporting requires being within 300m of the bin.`);
            }
        }

        const validIssue = ['Broken', 'Missing', 'Vandalized', 'Lid Jammed'].includes(issueType) ? issueType : 'Broken';

        bin.maintenanceStatus = validIssue === 'Missing' ? 'Missing' : 'Broken';
        bin.damageReports.push({
            issueType: validIssue,
            description: description || `Reported as ${validIssue} by citizen on-site`,
            reportedBy: reporterEmail || reporterName || 'Citizen',
            reportedAt: new Date(),
            status: 'Open'
        });

        await bin.save();

        console.log(`[Damage Report] 🔴 Bin ${bin.binId} reported as ${validIssue}! Maintenance case opened.`);

        return successResponse(res, 200, `Bin ${bin.binId} reported as ${validIssue}. Maintenance ticket opened for Admin.`, bin);
    } catch (error) {
        console.error('[Damage Report Error]:', error);
        return errorResponse(res, 500, error.message);
    }
};

/**
 * @desc    Get all open maintenance, broken/missing, and urgent cleaning cases
 * @route   GET /api/bins/maintenance-cases
 * @access  Admin / Cleaner
 */
exports.getMaintenanceCases = async (req, res, next) => {
    try {
        const bins = await Bin.find({
            $or: [
                { maintenanceStatus: { $in: ['Broken', 'Missing', 'Needs Repair'] } },
                { 'cleaningRequested.isRequested': true },
                { 'damageReports.status': 'Open' }
            ]
        }).sort({ updatedAt: -1 });

        const cases = [];

        bins.forEach(bin => {
            if (bin.maintenanceStatus !== 'Operational') {
                const latestDamage = bin.damageReports.filter(d => d.status === 'Open').slice(-1)[0];
                cases.push({
                    caseId: `MNT-${bin.binId}`,
                    binId: bin.binId,
                    type: 'Damage / Maintenance',
                    issueType: bin.maintenanceStatus,
                    description: latestDamage ? latestDamage.description : `Bin is currently marked as ${bin.maintenanceStatus}`,
                    reportedBy: latestDamage ? latestDamage.reportedBy : 'Citizen',
                    reportedAt: latestDamage ? latestDamage.reportedAt : bin.updatedAt,
                    status: 'Open',
                    location: bin.location,
                    fillPercentage: bin.fillPercentage
                });
            }

            if (bin.cleaningRequested && bin.cleaningRequested.isRequested) {
                cases.push({
                    caseId: `CLN-${bin.binId}`,
                    binId: bin.binId,
                    type: 'Urgent Cleaning Request',
                    issueType: 'Citizen Cleaning Call',
                    description: `Citizen requested urgent on-site cleaning (Calls: ${bin.cleaningRequested.count || 1})`,
                    reportedBy: bin.cleaningRequested.requestedBy || 'Citizen',
                    reportedAt: bin.cleaningRequested.requestedAt || bin.updatedAt,
                    status: 'Open',
                    location: bin.location,
                    fillPercentage: bin.fillPercentage
                });
            }
        });

        return successResponse(res, 200, 'Open maintenance cases fetched successfully', {
            totalCases: cases.length,
            cases
        });
    } catch (error) {
        console.error('[Maintenance Cases Error]:', error);
        return errorResponse(res, 500, error.message);
    }
};

/**
 * @desc    Resolve a maintenance or cleaning case
 * @route   PATCH /api/bins/:id/resolve-maintenance
 * @access  Admin
 */
exports.resolveMaintenanceCase = async (req, res, next) => {
    try {
        const { resolutionType = 'repaired', notes = 'Repaired and restored to active service' } = req.body;
        const bin = await findBinByIdOrBinId(req.params.id);

        if (!bin) {
            return errorResponse(res, 404, 'Smart Bin not found');
        }

        bin.maintenanceStatus = 'Operational';
        if (bin.cleaningRequested) {
            bin.cleaningRequested.isRequested = false;
        }

        bin.damageReports.forEach(r => {
            if (r.status === 'Open') {
                r.status = 'Resolved';
            }
        });

        await bin.save();

        console.log(`[Maintenance Resolved] ✅ Bin ${bin.binId} restored to Operational by Admin.`);

        return successResponse(res, 200, `Maintenance case for Bin ${bin.binId} resolved! Bin is now Operational.`, bin);
    } catch (error) {
        console.error('[Resolve Maintenance Error]:', error);
        return errorResponse(res, 500, error.message);
    }
};

/**
 * @desc    Smart Dustbin Locator: Find nearest matching dustbin by waste category
 * @route   POST /api/bins/find-nearest
 * @access  Public / Citizen
 */
exports.findNearestByCategory = async (req, res, next) => {
    try {
        const { userLatitude, userLongitude, category = 'plastic' } = req.body;

        const userLat = parseFloat(userLatitude) || 20.3537;
        const userLng = parseFloat(userLongitude) || 85.8170;
        const cat = category.toLowerCase().trim();

        // 1. Filter out missing or broken bins and find matching bins with available capacity (<95%)
        const availableBins = await Bin.find({
            maintenanceStatus: { $nin: ['Missing', 'Broken'] },
            fillPercentage: { $lt: 95 }
        });

        if (!availableBins.length) {
            return errorResponse(res, 404, 'No available operational bins found in area');
        }

        // Priority 1: Exact dedicated category match
        let matchingBins = availableBins.filter(b => {
            const wt = (b.wasteType || '').toLowerCase();
            if (cat === 'plastic') return wt === 'plastic';
            if (cat === 'paper' || cat === 'cardboard') return wt === 'paper';
            if (cat === 'liquid' || cat === 'organic') return wt === 'organic';
            if (cat === 'solid' || cat === 'metal') return wt === 'metal';
            return wt === cat;
        });

        // Priority 2: Fallback to mixed bins if no dedicated category bins exist
        if (!matchingBins.length) {
            matchingBins = availableBins.filter(b => (b.wasteType || '').toLowerCase() === 'mixed');
        }

        const pool = matchingBins.length ? matchingBins : availableBins;

        // 2. Compute distance for each candidate
        const candidates = pool.map(b => {
            const distKm = calculateHaversineDistanceKm(userLat, userLng, b.location.latitude, b.location.longitude);
            const distMeters = Math.round(distKm * 1000);
            const walkTimeMin = Math.max(1, Math.round(distMeters / 80)); // approx 80 meters/min walking speed
            return {
                ...b.toObject(),
                distanceKm: distKm,
                distanceMeters: distMeters,
                walkTimeMin
            };
        });

        // 3. Sort by distance ascending
        candidates.sort((a, b) => a.distanceMeters - b.distanceMeters);
        const nearest = candidates[0];

        // 4. Fetch walking road route from OSRM
        let routeCoordinates = [];
        try {
            const routeService = require('../services/routeService');
            const osrmData = await routeService.calculateRoadRoute(
                { latitude: userLat, longitude: userLng },
                [{ latitude: nearest.location.latitude, longitude: nearest.location.longitude }]
            );
            if (osrmData && osrmData.coordinates) {
                routeCoordinates = osrmData.coordinates;
            }
        } catch (rErr) {
            // Fallback straight line
            routeCoordinates = [
                [userLat, userLng],
                [nearest.location.latitude, nearest.location.longitude]
            ];
        }

        return successResponse(res, 200, `Found nearest ${category.toUpperCase()} dustbin: ${nearest.binId}`, {
            userLocation: { latitude: userLat, longitude: userLng },
            categoryRequested: category,
            nearestBin: nearest,
            distanceMeters: nearest.distanceMeters,
            walkTimeMin: nearest.walkTimeMin,
            routeCoordinates
        });
    } catch (error) {
        console.error('[Find Nearest Error]:', error);
        return errorResponse(res, 500, error.message);
    }
};

/**
 * @desc    Delete a smart bin
 * @route   DELETE /api/bins/:id
 * @access  Admin
 */
exports.deleteBin = async (req, res, next) => {
    try {
        const isObjectId = mongoose.Types.ObjectId.isValid(req.params.id);
        const bin = await Bin.findOneAndDelete(isObjectId ? { _id: req.params.id } : { binId: req.params.id.toUpperCase() });

        if (!bin) {
            return errorResponse(res, 404, 'Smart Bin not found');
        }

        return successResponse(res, 200, `Bin ${bin.binId} deleted successfully`);
    } catch (error) {
        console.error('[Delete Bin Error]:', error);
        return errorResponse(res, 500, error.message);
    }
};


