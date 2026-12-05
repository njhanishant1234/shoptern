const express = require('express');
const multer = require('multer');

const router = express.Router();

const {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getProductReviews,
  createProductReview
} = require('../controler/productcontroler');

const { protect } = require('../middleware/authMiddleware');
const { admin } = require('../middleware/adminMiddleware');

// Store uploaded files in memory for Cloudinary
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024
  }
});

// Get all products (supports ?search=&category=&sort=)
router.get('/', getProducts);

// Create a product (admin only)
router.post(
  '/',
  protect,
  admin,
  upload.single('image'),
  createProduct
);

// Product reviews
router.get('/:id/reviews', getProductReviews);
router.post('/:id/reviews', protect, createProductReview);

// Get one product
router.get('/:id', getProductById);

// Update a product (admin only)
router.put(
  '/:id',
  protect,
  admin,
  upload.single('image'),
  updateProduct
);

// Delete a product (admin only)
router.delete(
  '/:id',
  protect,
  admin,
  deleteProduct
);

module.exports = router;
