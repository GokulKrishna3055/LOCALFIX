const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    name: String,
    email: { type: String, unique: true },
    password: String,
    role: { type: String, enum: ['user', 'helper', 'admin'], default: 'user' },
    isVerifiedHelper: { type: Boolean, default: false }
});

module.exports = mongoose.model('User', userSchema);
