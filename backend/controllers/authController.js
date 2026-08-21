const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const { successResponse, errorResponse } = require('../utils/apiResponse');

/**
 * @desc    Register a new user
 * @route   POST /api/auth/register
 * @access  Public
 */
exports.register = async (req, res, next) => {
    try {
        const { name, email, password, role } = req.body;

        if (!name || !email || !password) {
            return errorResponse(res, 400, 'Please provide name, email, and password');
        }

        const userExists = await User.findOne({ email });
        if (userExists) {
            return errorResponse(res, 400, 'User with this email already exists');
        }

        const user = await User.create({
            name,
            email,
            password,
            role: role || 'user'
        });

        const token = generateToken(user._id, user.role);

        return successResponse(res, 201, 'User registered successfully', {
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            token
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Authenticate user & get token
 * @route   POST /api/auth/login
 * @access  Public
 */
exports.login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return errorResponse(res, 400, 'Please provide email and password');
        }

        const user = await User.findOne({ email });

        if (user && (await user.matchPassword(password))) {
            const token = generateToken(user._id, user.role);
            return successResponse(res, 200, 'Login successful', {
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                token
            });
        } else {
            return errorResponse(res, 401, 'Invalid email or password');
        }
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Reward Cleaner with Green Points
 * @route   PATCH /api/auth/cleaner/reward
 * @access  Public / Cleaner
 */
exports.rewardCleaner = async (req, res, next) => {
    try {
        const { email, pointsDelta = 50, type = 'emergency' } = req.body;

        if (!email) {
            return errorResponse(res, 400, 'Please provide cleaner email');
        }

        const cleaner = await User.findOne({ email, role: 'cleaner' });
        if (!cleaner) {
            return errorResponse(res, 404, 'Cleaner not found');
        }

        cleaner.greenPoints = (cleaner.greenPoints || 0) + Number(pointsDelta);
        if (type === 'emergency') {
            cleaner.emergencyCollectionsCount = (cleaner.emergencyCollectionsCount || 0) + 1;
        } else if (type === 'prevented') {
            cleaner.predictedOverflowsPreventedCount = (cleaner.predictedOverflowsPreventedCount || 0) + 1;
        }
        cleaner.collectionsCount = (cleaner.collectionsCount || 0) + 1;

        await cleaner.save();

        console.log(`[Cleaner Reward] 🏅 ${cleaner.name} awarded +${pointsDelta} Green Points! Total: ${cleaner.greenPoints}`);

        return successResponse(res, 200, `+${pointsDelta} Green Points awarded!`, {
            email: cleaner.email,
            name: cleaner.name,
            greenPoints: cleaner.greenPoints,
            collectionsCount: cleaner.collectionsCount,
            emergencyCollectionsCount: cleaner.emergencyCollectionsCount,
            predictedOverflowsPreventedCount: cleaner.predictedOverflowsPreventedCount
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Get current cleaner stats
 * @route   GET /api/auth/cleaner/stats/:email
 * @access  Public / Cleaner
 */
exports.getCleanerStats = async (req, res, next) => {
    try {
        const cleaner = await User.findOne({ email: req.params.email, role: 'cleaner' });
        if (!cleaner) {
            return errorResponse(res, 404, 'Cleaner not found');
        }

        return successResponse(res, 200, 'Cleaner stats fetched', {
            email: cleaner.email,
            name: cleaner.name,
            greenPoints: cleaner.greenPoints || 100,
            collectionsCount: cleaner.collectionsCount || 5,
            emergencyCollectionsCount: cleaner.emergencyCollectionsCount || 1,
            predictedOverflowsPreventedCount: cleaner.predictedOverflowsPreventedCount || 1
        });
    } catch (error) {
        next(error);
    }
};

/**
 * @desc    Get current logged in user profile
 * @route   GET /api/auth/me
 * @access  Private (Requires token)
 */
exports.getMe = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).select('-password');
        if (!user) {
            return errorResponse(res, 404, 'User not found');
        }
        return successResponse(res, 200, 'User profile fetched successfully', user);
    } catch (error) {
        next(error);
    }
};

