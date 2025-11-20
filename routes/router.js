const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/userSchema');
const bcrypt = require('bcrypt');
const Repository = require('../models/Repository');
const { authenticateToken, generateToken } = require('../middleware/jwtAuth');
const axios = require('axios');

require('dotenv').config();


const router = express.Router();

router.get('/', async (req, res) => {
    res.render('login', { title: 'Login' });
});

router.get('/signup', async (req, res) => {
    res.render('signup', { title: 'Signup' });
});

router.get('/home', authenticateToken, async (req, res) => {
    res.render('home', { username: req.user ? req.user.name : 'Guest', title: 'Home' });
});

router.get('/user/', authenticateToken, (req, res) => {
    res.redirect('/repo/search');
});

router.get('/profile', authenticateToken, async (req, res) => {
    res.render('profile', {
        username: req.user ? req.user.name : 'Guest',
        useremail: req.user ? req.user.email : 'Guest-Login',
        title: 'Profile'
    });
});

router.post('/logout', async (req, res) => {
    res.clearCookie('token');
    res.redirect('/?message=you+are+logged+out');
});

router.post('/', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
        return res.redirect(`/?error=${encodeURIComponent('email and password are required')}`);
    }
    try {
        const user = await User.findOne({ email });
        if (!user) {
            return res.redirect(`/?error=${encodeURIComponent('no user found with this email')}`);
        }
        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return res.redirect(`/?error=${encodeURIComponent('invalid email or password')}`);
        }
        const token = generateToken(user);
        res.cookie('token', token, {
            httpOnly: true
        });
        return res.redirect(`/home?message=welcome+${encodeURIComponent(user.name)}`);
    } catch (err) {
        console.log(`Error logging in: ${err}`);
        return res.redirect(`/?error=${encodeURIComponent('internal server error')}`);
    }
});

router.post('/signup', async (req, res) => {
    const { name, email, dob, password } = req.body;
    if (!name || !email || !dob || !password) {
        return res.redirect(`/signup?error=${encodeURIComponent('all fields are required')}`);
    }
    try {
        const userEmail = await User.findOne({ email });
        if (userEmail) {
            return res.redirect(`/signup?error=${encodeURIComponent('already registered email')}`);
        }
        const dateOfBirth = new Date(dob);
        if (isNaN(dateOfBirth.getTime())) {
            return res.redirect(`/signup?error=${encodeURIComponent('Invalid date of birth')}`);
        }
        const today = new Date();
        if (dateOfBirth > today) {
            return res.redirect(`/signup?error=${encodeURIComponent('Date of birth cannot be in the future')}`);
        }
        let age = today.getFullYear() - dateOfBirth.getFullYear();
        const m = today.getMonth() - dateOfBirth.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < dateOfBirth.getDate())) {
            age--;
        }

        if (age < 10) {
            return res.redirect(`/signup?error=${encodeURIComponent('Not eligible: age must be at least 10')}`);
        }
        // Fixed: Use dateOfBirth instead of dateofbirth to match schema
        const newUser = new User({ name, email, dateofbirth: dateOfBirth, password});
        await newUser.save();
        const token = generateToken(newUser);
        res.cookie('token', token, {
            httpOnly: true
        });
        return res.redirect(`/home?message=${encodeURIComponent('you are registered')}`);
    } catch (err) {
        console.log(`Error signing up: ${err}`);
        return res.redirect(`/signup?error=${encodeURIComponent('internal server error')}`);
    }
});


router.post('/profile/change-password', authenticateToken, async (req, res) => {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
        return res.redirect(`/profile?error=${encodeURIComponent('Current and new password are required')}`);
    }

    try {
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.redirect(`/profile?error=${encodeURIComponent('User not found')}`);
        }

        const isPasswordValid = await user.comparePassword(currentPassword);
        if (!isPasswordValid) {
            return res.redirect(`/profile?error=${encodeURIComponent('Current password is incorrect')}`);
        }

        // Directly assign plain text — it will be hashed automatically in pre('save') middleware
        user.password = newPassword;
        await user.save();

        return res.redirect(`/profile?message=${encodeURIComponent('Password changed successfully')}`);
    } catch (err) {
        console.error('Error changing password:', err);
        return res.redirect(`/profile?error=${encodeURIComponent('Failed to change password')}`);
    }
});


router.post('/profile/delete', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        await Repository.deleteMany({ owner: userId });
        await User.findByIdAndDelete(userId);
        res.clearCookie('token');
        return res.redirect(`/?message=${encodeURIComponent('account deleted successfully')}`);
    } catch (err) {
        console.log(`Error deleting account: ${err}`);
        return res.redirect(`/profile?error=${encodeURIComponent('failed to delete account')}`);
    }
});

router.get('/dashboard', authenticateToken, async (req, res) => {
    try {
        if (mongoose.connection.readyState !== 1) {
            return res.redirect(`/?error=${encodeURIComponent('database not connected')}`);
        }
        // Sort by createdAt in descending order to show newest repositories first
        const userRepos = await Repository.find({ owner: req.user.id }).sort({ createdAt: -1 });
        const formattedRepos = userRepos.map(repo => ({
            ...repo._doc,
            description: repo.description || 'No description'
        }));
        res.render('dashboard', {
            username: req.user ? req.user.name : 'Guest',
            repos: formattedRepos,
            title: 'Dashboard'
        });
    } catch (err) {
        console.log('Error loading dashboard:', err);
        res.redirect(`/?error=${encodeURIComponent('failed to load dashboard')}`);
    }
});

router.get('/layout', authenticateToken, (req, res) => {
  try {
    res.render('layout', {
      username: req.user?.name || 'Guest',
      title: 'Layout Test Page'
    });
  } catch (err) {
    console.error('Error rendering /layout:', err);
    res.status(500).send('Internal Server Error');
  }
});


router.post('/chat/api', authenticateToken, async (req, res) => {
    try {
        // Fix 1: Accept both 'message' and 'content' from frontend
        const { message, content } = req.body;
        const userMessage = message || content;
        
        if (!userMessage) {
            return res.status(400).json({ error: 'Message is required' });
        }

        const response = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.API_KEY}`, {
            contents: [
                {
                    parts: [
                        {
                            text: userMessage
                        }
                    ]
                }
            ]
        }, {
            headers: {
                'Content-Type': 'application/json'
            }
        });

        const data = response.data;
        
        // Fix 2: Correct response parsing for Gemini API (not OpenAI format)
        if (data.candidates && data.candidates.length > 0 && data.candidates[0].content) {
            const reply = data.candidates[0].content.parts[0].text;
            res.json({ reply });
        } else if (data.error) {
            console.error('Gemini API error:', data.error);
            res.status(500).json({ 
                error: 'AI service error', 
                details: data.error.message || 'Unknown error from AI service'
            });
        } else {
            res.status(500).json({ error: 'No response received from Gemini AI' });
        }
    } catch (error) {
        console.error('Gemini AI error:', error);
        
        // Fix 3: Better error handling
        if (error.response) {
            console.error('Error response:', error.response.data);
            res.status(500).json({ 
                error: 'Error processing your message',
                details: error.response.data?.error?.message || error.response.statusText
            });
        } else {
            res.status(500).json({ 
                error: 'Error processing your message',
                details: error.message 
            });
        }
    }
});


module.exports = router;