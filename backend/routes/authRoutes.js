const express = require('express');
const { register, login, getMe, rewardCleaner, getCleanerStats } = require('../controllers/authController');
const { protect } = require('../middlewares/authMiddleware');

const router = express.Router();

// Public auth routes
router.post('/register', register);
router.post('/login', login);

// Cleaner reward & stats
router.patch('/cleaner/reward', rewardCleaner);
router.get('/cleaner/stats/:email', getCleanerStats);

// Protected routes
router.get('/me', protect, getMe);

module.exports = router;
