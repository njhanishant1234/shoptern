const express = require('express');

const {
  registerUser,
  loginUser,
  getUsers
} = require('../controler/authcontroler');

const { protect } = require('../middleware/authMiddleware');
const { admin } = require('../middleware/adminMiddleware');

const router = express.Router();

router.post('/register', registerUser);
router.post('/login', loginUser);
router.get('/users', protect, admin, getUsers);
router.post('/verify-email', async (req, res) => {
  return res.status(501).json({
    message: 'Email verification is not enabled yet'
  });
});

module.exports = router;
