const express = require('express');
const { getPaymentConfig, createOrder, verifyPayment } = require('../controler/paymentcontroler');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/config', getPaymentConfig);
router.post('/order', protect, createOrder);
router.post('/verify', protect, verifyPayment);

module.exports = router;
