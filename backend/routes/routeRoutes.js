const express = require('express');
const { calculateRoute, getCleanerRoadRoute } = require('../controllers/routeController');

const router = express.Router();

// Calculate road-following route
router.post('/calculate', calculateRoute);

// Get road route for cleaner
router.get('/cleaner/:email', getCleanerRoadRoute);

module.exports = router;
