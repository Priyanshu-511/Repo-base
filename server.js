const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const mongoose = require('mongoose');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const cors = require('cors');

// Import models
const Message = require('./models/message');

// Import middleware and routes
const { authenticateToken } = require('./middleware/jwtAuth');
const connectDB = require('./db/database');
const router = require('./routes/router');
const repoRouter = require('./routes/repo');

const PORT = process.env.PORT || 3000;
const app = express();
const server = http.createServer(app);
const io = new Server(server);

// View engine setup
app.set('view engine', 'ejs');
app.set('views', './views');
app.set('view cache', false);

// Middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", "data:", "https:"],
        },
    },
}));

app.use(cors())
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());

// Static files
app.use('/public', express.static(path.join(__dirname, 'public')));

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Protected uploads route
app.use('/uploads', authenticateToken, express.static(path.join(__dirname, 'uploads')));

// File access control
app.get('/uploads/:filename', authenticateToken, async (req, res) => {
    try {
        const Repository = require('./models/Repository');
        const filename = req.params.filename;

        // Check if user has access to this file
        const repo = await Repository.findOne({ files: filename });
        if (!repo) {
            return res.status(404).send('File not found');
        }

        const isOwner = repo.owner.toString() === req.user.id;
        if (!repo.public && !isOwner) {
            return res.status(403).send('Access denied');
        }

        const filePath = path.join(__dirname, 'uploads', filename);

        // Check if file exists
        if (!fs.existsSync(filePath)) {
            return res.status(404).send('File not found');
        }

        res.sendFile(filePath);
    } catch (err) {
        console.log('File access error:', err);
        res.status(500).send('Error accessing file');
    }
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Global Error:', err);

    // Handle different types of errors
    if (err.name === 'ValidationError') {
        return res.status(400).redirect(`back?error=${encodeURIComponent('Invalid data provided')}`);
    }

    if (err.name === 'CastError') {
        return res.status(400).redirect(`back?error=${encodeURIComponent('Invalid ID format')}`);
    }

    if (err.code === 11000) {
        return res.status(400).redirect(`back?error=${encodeURIComponent('Duplicate entry')}`);
    }

    // Default error response
    res.status(500).redirect('/?error=something+went+wrong');
});

// Routes
app.use('/', router);
app.use('/repo', repoRouter);

// 404 handler
app.use((req, res) => {
    res.status(404).send(`
        <html>
            <head><title>404 - Page Not Found</title></head>
            <body>
                <h1>404 - Page Not Found</h1>
                <p>The page you are looking for does not exist.</p>
                <a href="/">Go back to home</a>
            </body>
        </html>
    `);
});

// Start server after database connection
connectDB().then(() => {
    console.log('Database connected successfully');

    // Socket.IO connection handling
    io.on('connection', (socket) => {
        console.log('A user connected:', socket.id);

        // Load chat history - MODIFIED to keep latest messages on top
        socket.on('loadChatHistory', async () => {
            try {
                // Get the latest 50 messages (newest first) and keep them in that order
                const messages = await Message.find()
                    .sort({ timestamp: -1 }) // Get newest first
                    .limit(50) // Limit to last 50 messages
                    .lean();

                // Send messages as-is (newest first, will display on top)
                socket.emit('chatHistory', messages);
            } catch (err) {
                console.error('Error loading chat history:', err);
                socket.emit('error', 'Failed to load chat history');
            }
        });

        // Handle new message - MODIFIED to prepend new messages
        socket.on('sendMessage', async (messageData) => {
            try {
                // Validate message data
                if (!messageData.sender || !messageData.content) {
                    socket.emit('error', 'Invalid message data');
                    return;
                }

                const newMessage = new Message({
                    sender: messageData.sender,
                    content: messageData.content,
                    timestamp: new Date()
                });

                await newMessage.save();

                // Broadcast to all clients with a flag indicating it's a new message
                // This helps the client know to prepend it to the top
                io.emit('newMessage', {
                    ...newMessage.toObject(),
                    isNew: true
                });
            } catch (err) {
                console.error('Error saving message:', err);
                socket.emit('error', 'Failed to send message');
            }
        });

        // Reset messages handler
        socket.on('resetMessages', async () => {
            try {
                const result = await Message.deleteMany({});
                console.log(`Deleted ${result.deletedCount} messages`);
                io.emit('messagesReset', { deletedCount: result.deletedCount });
            } catch (err) {
                console.error('Error resetting messages:', err);
                socket.emit('error', 'Failed to reset messages');
            }
        });

        socket.on('disconnect', (reason) => {
            console.log('A user disconnected:', socket.id, 'Reason:', reason);
        });
    });

    server.listen(PORT, (err) => {
        if (err) {
            console.error(`Server failed to start: ${err}`);
            process.exit(1);
        } else {
            console.log(`Server is running on http://localhost:${PORT}`);
        }
    });
}).catch((err) => {
    console.error('Failed to connect to database:', err);
    process.exit(1);
});