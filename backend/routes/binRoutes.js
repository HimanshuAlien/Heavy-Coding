const express = require('express');
const multer = require('multer');
const {
    analyzeAndCreateBin,
    getAllBins,
    getBinById,
    assignCleaner,
    updateBinStatus,
    deleteBin,
    getPriorityQueue,
    getCleaners,
    getSegregationAnalytics,
    getNearbyUnassignedBins,
    getMaintenanceCases,
    findNearestByCategory,
    requestCleaning,
    reportDamage,
    resolveMaintenanceCase,
    autoClaimBin,
    getCitizenLeaderboard
} = require('../controllers/binController');
const { protect } = require('../middlewares/authMiddleware');

const router = express.Router();

// Configure Multer for in-memory image uploads
const storage = multer.memoryStorage();
const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Smart Bin AI Analysis & Creation (Step 1 & Step 2 & Step 3)
router.post('/analyze', upload.single('image'), analyzeAndCreateBin);

// Citizen Green Points Leaderboard
router.get('/citizen-leaderboard', getCitizenLeaderboard);

// Priority Queue, Cleaners List & Segregation Analytics (Pages A1, A2)
router.get('/priority-queue', getPriorityQueue);
router.get('/cleaners', getCleaners);
router.get('/segregation-analytics', getSegregationAnalytics);
router.get('/nearby-unassigned', getNearbyUnassignedBins);
router.get('/maintenance-cases', getMaintenanceCases);

// Smart Category Locator (Find nearest plastic/solid/liquid/paper dustbin)
router.post('/find-nearest', findNearestByCategory);

// Bin retrieval (Step 4 for Leaflet & Dashboard)
router.get('/', getAllBins);
router.get('/:id', getBinById);

// 300m Citizen Actions: Request Cleaning & Report Damage / Broken / Missing
router.post('/:id/request-cleaning', requestCleaning);
router.post('/:id/report-damage', reportDamage);
router.patch('/:id/resolve-maintenance', resolveMaintenanceCase);

// Cleaner assignment, auto-claim & status updates
router.post('/:id/auto-claim', autoClaimBin);
router.patch('/:id/assign', assignCleaner);
router.patch('/:id/status', updateBinStatus);
router.delete('/:id', deleteBin);

module.exports = router;
