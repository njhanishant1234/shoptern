const jwt = require('jsonwebtoken');
const User = require('../model/user');

const protect = async (req, res, next) => {
    let token;

    if (
        req.headers.authorization &&
        req.headers.authorization.startsWith('Bearer ')
    ) {
        try {
            token = req.headers.authorization.split(' ')[1];

            const decoded = jwt.verify(
                token,
                process.env.JWT_SECRET
            );

            console.log("DECODED TOKEN:", decoded);

            req.user = await User.findById(decoded.id).select('-password');

            console.log("USER FROM DATABASE:", req.user);
            console.log("USER ROLE:", req.user?.role);

            if (!req.user) {
                return res.status(401).json({
                    message: 'User not found'
                });
            }

            return next();

        } catch (error) {
            console.log("AUTH ERROR:", error.message);

            return res.status(401).json({
                message: 'Not authorized, token failed'
            });
        }
    }

    return res.status(401).json({
        message: 'Not authorized, no token'
    });
};

module.exports = { protect };