
const express = require('express');
const multer = require('multer');

const {
  addOrderItems,
  getMyOrders,
  getOrders,
  updateOrderStatus
} = require('../controler/ordercontroler');

const { protect } = require('../middleware/authMiddleware');
const { admin } = require('../middleware/adminMiddleware');

const router = express.Router();
const upload = multer();

// Create a new order
router.post('/', protect, upload.none(), addOrderItems);

// Get all orders (admin only)
router.get('/', protect, admin, getOrders);

// Get logged-in user's orders
router.get('/myorders', protect, getMyOrders);

// Update order status (admin only)
router.put('/:id/status', protect, admin, updateOrderStatus);

module.exports = router;

