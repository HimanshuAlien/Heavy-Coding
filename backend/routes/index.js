const express = require('express');
const authRoutes = require('./authRoutes');
const binRoutes = require('./binRoutes');

const router = express.Router();

const routeRoutes = require('./routeRoutes');

// Health / API status route
router.get('/health', (req, res) => {
    res.json({
        success: true,
        message: 'API is running smoothly',
        timestamp: new Date().toISOString()
    });
});

// Domain Routes
router.use('/auth', authRoutes);
router.use('/bins', binRoutes);
router.use('/routes', routeRoutes);

module.exports = router;
