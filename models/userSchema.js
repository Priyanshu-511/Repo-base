const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        validate: {
            validator: function(v) {
                return /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/.test(v);
            },
            message: 'Please enter a valid email address'
        }
    },
    dateofbirth: {
        type: Date,
        required: true,
        validate: {
            validator: function (value) {
                return value <= new Date(); // DOB should not be in the future
            },
            message: 'Date of birth cannot be in the future.'
        }
    },
    password: {
        type: String,
        required: true
    }
}, {
    timestamps: true // This adds createdAt and updatedAt fields
});

userSchema.virtual('age').get(function () {
    const today = new Date();
    const dob = new Date(this.dateofbirth);
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
        age--;
    }
    return age;
});

// Ensure virtual fields are serialized
userSchema.set('toJSON', {
    virtuals: true
});

userSchema.pre('save', async function(next) {
    const person = this;
    if (!person.isModified('password')) {
        return next();
    }
    try {
        // Generate salt and hash the password
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(person.password, saltRounds);
        person.password = hashedPassword;
        next();
    } catch (error) {
        next(error);
    }
});

userSchema.methods.comparePassword = async function(candidatePassword) {
    try {
        return await bcrypt.compare(candidatePassword, this.password);
    } catch (error) {
        throw error;
    }
};

// Index for better query performance
userSchema.index({ email: 1 });

const User = mongoose.model('User', userSchema);

module.exports = User;