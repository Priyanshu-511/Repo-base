const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/userSchema');
const multer = require('multer');
const Repository = require('../models/Repository');
const { authenticateToken } = require('../middleware/jwtAuth');
const archiver = require('archiver');
const fs = require('fs');
const path = require('path');

const router = express.Router();

const uploadDir = path.join(__dirname, '../Uploads');
try {
    if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
    }
    fs.accessSync(uploadDir, fs.constants.W_OK);
} catch (err) {
    console.error(`Upload directory error: ${err}`);
    throw new Error('Cannot create or access upload directory');
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const sanitizedName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
        cb(null, Date.now() + '-' + sanitizedName);
    }
});

const fileFilter = (req, file, cb) => {
    // const allowedTypes = /\.(jpg|jpeg|png|gif|pdf|txt|doc|docx|zip|js|html|css|json|md|ejs|svg)$/i;
    const allowedTypes = /.*/i;
    if (allowedTypes.test(file.originalname)) {
        cb(null, true);
    } else {
        cb(new Error('File type not allowed'), false);
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: { fileSize: 10 * 1024 * 1024, files: 10 }
});

router.get('/create', authenticateToken, (req, res) => {
    try {
        res.render('createRepo', { 
            username: req.user?.name || 'Guest', 
            title: 'Create Repository' 
        });
    } catch (err) {
        console.error('Render error:', err);
        res.status(500).send('Error loading create repository page');
    }
});

router.post('/create', authenticateToken, (req, res, next) => {
    upload.array('files', 10)(req, res, err => {
        if (err instanceof multer.MulterError) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                return res.redirect(`/repo/create?error=${encodeURIComponent('file size exceeds 10MB')}`);
            }
            if (err.code === 'LIMIT_FILE_COUNT') {
                return res.redirect(`/repo/create?error=${encodeURIComponent('too many files')}`);
            }
            return res.redirect(`/repo/create?error=${encodeURIComponent('upload error')}`);
        } else if (err) {
            return res.redirect(`/repo/create?error=${encodeURIComponent('invalid file type')}`);
        }
        next();
    });
}, async (req, res) => {
    const { name, public, description } = req.body;
    const isPublic = public === 'on';

    if (!name || name.trim() === '') {
        return res.redirect(`/repo/create?error=${encodeURIComponent('repository name is required')}`);
    }
    if (description && description.length > 500) {
        return res.redirect(`/repo/create?error=${encodeURIComponent('description too long')}`);
    }

    try {
        const files = req.files ? req.files.map(file => file.filename) : [];
        const newRepo = new Repository({
            name: name.trim(),
            owner: req.user.id,
            files,
            public: isPublic,
            createdAt: Date.now(),
            description: description || ''
        });

        newRepo.html_url = `/repo/view/${newRepo._id}`;
        await newRepo.save();
        return res.redirect(`/dashboard?message=${encodeURIComponent('repository created successfully')}`);
    } catch (err) {
        console.log(`Error creating repo: ${err}`);
        return res.redirect(`/repo/create?error=${encodeURIComponent('failed to create repository')}`);
    }
});

router.get('/view/:id', authenticateToken, async (req, res) => {
    try {
        const repo = await Repository.findById(req.params.id).populate('owner');
        if (!repo) {
            return res.redirect(`/dashboard?error=${encodeURIComponent('repository not found')}`);
        }

        const isOwner = repo.owner._id.toString() === req.user.id;
        if (!repo.public && !isOwner) {
            return res.redirect(`/dashboard?error=${encodeURIComponent('unauthorized access')}`);
        }

        res.render('repoView', {
            repo,
            username: req.user?.name || 'Guest',
            isOwner,
            title: `Repository: ${repo.name}`
        });
    } catch (err) {
        console.log(`Error viewing repo: ${err}`);
        return res.redirect(`/dashboard?error=${encodeURIComponent('failed to view repository')}`);
    }
});

router.post('/delete/:id', authenticateToken, async (req, res) => {
    try {
        const repoId = req.params.id;
        const repo = await Repository.findById(repoId);
        if (!repo) {
            return res.redirect(`/dashboard?error=${encodeURIComponent('repository not found')}`);
        }
        if (repo.owner.toString() !== req.user.id) {
            return res.redirect(`/dashboard?error=${encodeURIComponent('unauthorized access')}`);
        }
        await Repository.findByIdAndDelete(repoId);
        return res.redirect(`/dashboard?message=${encodeURIComponent('repository deleted successfully')}`);
    } catch (err) {
        console.error('Delete error:', err);
        return res.redirect(`/dashboard?error=${encodeURIComponent('failed to delete repository')}`);
    }
});

router.get('/search', authenticateToken, async (req, res) => {
    try {
        res.render('search', {
            repos: [],
            users: [],
            query: '',
            username: req.user?.name || 'Guest',
            user: { id: req.user.id }, // Pass user.id for ownership checks
            title: 'Search Repositories and Users'
        });
    } catch (err) {
        console.log(`Error rendering search page: ${err}`);
        return res.redirect(`/dashboard?error=${encodeURIComponent('failed to load search page')}`);
    }
});

router.post('/search', authenticateToken, async (req, res) => {
    const query = req.body.query ? req.body.query.replace(/[$^.*+?()[\]{}|]/g, '\\$&').trim() : '';

    if (!query) {
        return res.render('search', {
            repos: [],
            users: [],
            query: '',
            username: req.user?.name || 'Guest',
            user: { id: req.user.id },
            title: 'Search Results',
            error: 'Please provide a search query'
        });
    }

    try {
        const users = await User.find({
            $or: [
                { name: { $regex: query, $options: 'i' } },
                { email: { $regex: query, $options: 'i' } }
            ]
        }).select('name email _id');

        const formattedUsers = users.map(user => ({
            name: user.name,
            email: user.email,
            profile_url: `/repo/profile/view/${user._id}`
        }));

        let repos = [];
        if (query) {
            repos = await Repository.find({
                $or: [
                    { name: { $regex: query, $options: 'i' }, public: true },
                    { name: { $regex: query, $options: 'i' }, owner: req.user.id }
                ]
            }).populate('owner', 'name _id');

            if (users.length === 1) {
                const userRepos = await Repository.find({
                    owner: users[0]._id,
                    public: true
                }).populate('owner', 'name _id');
                repos = [...new Set([...repos, ...userRepos])];
            }
        }

        const formattedRepos = repos.map(repo => ({
            ...repo._doc,
            html_url: `/repo/view/${repo._id}`,
            owner: { _id: repo.owner?._id, login: repo.owner?.name || 'Unknown' },
            description: repo.description || 'No description'
        }));

        res.render('search', {
            repos: formattedRepos,
            users: formattedUsers,
            query,
            username: req.user?.name || 'Guest',
            user: { id: req.user.id },
            title: 'Search Results'
        });
    } catch (err) {
        console.error(`Error searching: ${err}`);
        return res.redirect(`/dashboard?error=${encodeURIComponent('failed to search')}`);
    }
});

router.post('/clone/:id', authenticateToken, async (req, res) => {
    try {
        const repo = await Repository.findById(req.params.id).populate('owner');
        if (!repo) {
            return res.redirect(`/repo/search?error=${encodeURIComponent('repository not found')}`);
        }

        const isOwner = repo.owner._id.toString() === req.user.id;
        if (!repo.public && !isOwner) {
            return res.redirect(`/repo/search?error=${encodeURIComponent('unauthorized access')}`);
        }

        if (repo.files.length === 0) {
            return res.redirect(`/repo/search?error=${encodeURIComponent('no files to download')}`);
        }

        const validFiles = repo.files.filter(file => fs.existsSync(path.join(uploadDir, file)));
        if (validFiles.length === 0) {
            return res.redirect(`/repo/search?error=${encodeURIComponent('no valid files to download')}`);
        }

        const totalSize = validFiles.reduce((sum, file) => {
            const filePath = path.join(uploadDir, file);
            return sum + (fs.existsSync(filePath) ? fs.statSync(filePath).size : 0);
        }, 0);
        if (totalSize > 100 * 1024 * 1024) { // 100MB limit
            return res.redirect(`/repo/search?error=${encodeURIComponent('repository too large to download')}`);
        }

        res.setHeader('Content-Disposition', `attachment; filename=${repo.name}.zip`);
        res.setHeader('Content-Type', 'application/zip');

        const archive = archiver('zip', { zlib: { level: 9 } });

        archive.on('error', err => {
            console.error(`Archive error: ${err}`);
            res.redirect(`/repo/search?error=${encodeURIComponent('failed to create archive')}`);
        });

        archive.pipe(res);

        for (const file of validFiles) {
            const filePath = path.join(uploadDir, file);
            archive.file(filePath, { name: file });
        }

        archive.finalize();
    } catch (err) {
        console.log(`Error downloading repo: ${err}`);
        return res.redirect(`/repo/search?error=${encodeURIComponent('failed to download repository')}`);
    }
});

router.get('/profile/view/', authenticateToken, async (req, res) => {
    try {
        const users = await User.find().select('name email _id');
        
        const formattedUsers = users.map(user => ({
            name: user.name,
            email: user.email,
            _id: user._id,
            profile_url: `/repo/profile/view/${user._id}`
        }));

        res.render('selectUser', {
            users: formattedUsers,
            profileUser: null,
            repositories: null,
            username: req.user?.name || 'Guest',
            title: 'Select a User'
        });
    } catch (err) {
        console.error(`Error listing users: ${err}`);
        res.redirect(`/dashboard?error=${encodeURIComponent('failed to load users')}`);
    }
});

router.get('/profile/view/:userId', async (req, res) => {
    try {
        const userId = req.params.userId;
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).send('Invalid user ID');
        }

        const user = await User.findById(userId).select('name email dateofbirth _id').lean();
        if (!user) {
            return res.status(404).send('User not found');
        }

        let age = null;
        if (user.dateofbirth) {
            const today = new Date();
            const birthDate = new Date(user.dateofbirth);
            age = today.getFullYear() - birthDate.getFullYear();
            const monthDiff = today.getMonth() - birthDate.getMonth();
            
            // Adjust age if birthday hasn't occurred this year yet
            if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
                age--;
            }
        }

        const repositories = await Repository.find({ 
            owner: userId,
            public: true
        }).select('name description html_url createdAt').lean();

        const formattedRepositories = repositories.map(repo => ({
            ...repo,
            html_url: `/repo/view/${repo._id}`,
            description: repo.description || 'No description'
        }));

        res.render('selectUser', { 
            profileUser: {
                ...user,
                age: age
            }, 
            repositories: formattedRepositories,
            users: null,
            username: req.user?.name || 'Guest',
            title: `${user.name}'s Profile`,
        });
    } catch (err) {
        console.error(`Error viewing user profile: ${err}`);
        res.status(500).send('Server error');
    }
});

module.exports = router;