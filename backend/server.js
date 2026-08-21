const path = require('path');
const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const connectDB = require('./config/db');
const apiRoutes = require('./routes/index');
const { notFound, errorHandler } = require('./middlewares/errorMiddleware');

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });

// Connect to MongoDB database
connectDB();

const app = express();

// Middlewares (Support large base64 image uploads up to 50MB)
app.use(cors({
    origin: '*', // Allows frontend running on any port/domain (e.g. 5500, 3000) during dev
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve frontend static assets (allows serving unified app or independent client)
app.use(express.static(path.join(__dirname, '../frontend')));

// Mount API routes under /api
app.use('/api', apiRoutes);

// Root fallback / healthcheck (if not serving static index.html)
app.get('/api-status', (req, res) => {
    res.json({
        status: 'online',
        message: 'Backend server is active',
        environment: process.env.NODE_ENV || 'development'
    });
});

// Error handling middlewares
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`[Server] Server running on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
    console.log(`[Server] API available at http://localhost:${PORT}/api`);
});

module.exports = app;
