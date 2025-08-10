const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const User = require('./models/user.model');
const Issue = require('./models/issue.model');

const app = express();
app.use(express.json());

// ===== Middleware for authentication =====
const protect = async (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ message: 'No token' });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = await User.findById(decoded.id);
        next();
    } catch {
        res.status(401).json({ message: 'Invalid token' });
    }
};

// ===== Role middleware =====
const roleCheck = (roles) => (req, res, next) => {
    if (!roles.includes(req.user.role)) {
        return res.status(403).json({ message: 'Access denied' });
    }
    next();
};

// ===== AUTH ROUTES =====
app.post('/api/register', async (req, res) => {
    const { name, email, password, role } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ name, email, password: hashedPassword, role });
    await user.save();
    res.json({ message: 'User registered successfully' });
});

app.post('/api/login', async (req, res) => {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: 'Invalid credentials' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: 'Invalid credentials' });

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, role: user.role, isVerifiedHelper: user.isVerifiedHelper });
});

// ===== ISSUE ROUTES =====
// Create issue (User only)
app.post('/api/issues', protect, roleCheck(['user']), async (req, res) => {
    const issue = new Issue({ ...req.body, createdBy: req.user._id });
    await issue.save();
    res.json(issue);
});

// Get all issues
app.get('/api/issues', protect, async (req, res) => {
    const issues = await Issue.find()
        .populate('createdBy', 'name')
        .populate('assignedTo', 'name');
    res.json(issues);
});

// Assign issue (Helper only & must be verified)
app.patch('/api/issues/:id/assign', protect, roleCheck(['helper']), async (req, res) => {
    if (!req.user.isVerifiedHelper) {
        return res.status(403).json({ message: 'Helper not verified' });
    }
    const issue = await Issue.findByIdAndUpdate(
        req.params.id,
        { assignedTo: req.user._id, status: 'in-progress' },
        { new: true }
    );
    res.json(issue);
});

// ===== ADMIN ROUTES =====
app.patch('/api/admin/verify-helper/:id', protect, roleCheck(['admin']), async (req, res) => {
    const helper = await User.findByIdAndUpdate(
        req.params.id,
        { isVerifiedHelper: true },
        { new: true }
    );
    res.json(helper);
});

// ===== Connect DB & Start Server =====
mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log("✅ Connected to MongoDB");
        app.listen(3000, () => console.log("🚀 Server running on port 3000"));
    })
    .catch(() => console.log("❌ DB connection failed"));
