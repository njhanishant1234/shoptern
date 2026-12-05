const admin = (req, res, next) => {

    console.log("REQ.USER =", req.user);
    console.log("REQ.USER.ROLE =", req.user?.role);

    if (req.user && req.user.role == "admin") {
        next();
    } else {
        res.status(403).json({
            message: "Not authorized as admin"
        });
    }
};

module.exports = { admin };