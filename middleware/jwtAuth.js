const jwt = require('jsonwebtoken');

const secretKey = process.env.JWT_SECRET_KEY || 'NoDev';

const authenticateToken = (req, res, next) => {
    // Read token from cookie instead of Authorization header
    const token = req.cookies.token;

    if (!token) {
        return res.redirect('/?error=please+login+first');
    }

    jwt.verify(token, secretKey, (err, user) => {
        if (err) {
            return res.redirect('/?error=invalid+session+please+login+again');
        }
        req.user = user;
        next();
    });
};

const generateToken = (user) => {
    return jwt.sign(
        { id: user._id, name: user.name, email: user.email },
        secretKey,
        { expiresIn: '12h' } // Added expiration for security
    );
};

module.exports = {
    authenticateToken,
    generateToken
};