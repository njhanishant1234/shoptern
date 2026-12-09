const Product = require('../model/product');
const Review = require('../model/review');
const Order = require('../model/order');
const cloudinary = require('../config/cloudinary');
const streamifier = require('streamifier');

const parseGalleryImages = (rawImages, primaryUrl = '') => {
  let list = [];
  if (Array.isArray(rawImages)) {
    list = rawImages;
  } else if (typeof rawImages === 'string' && rawImages.trim()) {
    try {
      const parsed = JSON.parse(rawImages);
      list = Array.isArray(parsed) ? parsed : rawImages.split(/[\n,]+/);
    } catch {
      list = rawImages.split(/[\n,]+/);
    }
  }
  const normalized = list
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
  if (primaryUrl && !normalized.includes(primaryUrl)) {
    normalized.unshift(primaryUrl);
  }
  return Array.from(new Set(normalized));
};

// ==========================================
// Upload image to Cloudinary
// ==========================================
const uploadToCloudinary = (buffer) => {
return new Promise((resolve, reject) => {
const uploadStream = cloudinary.uploader.upload_stream(
{
folder: 'shopturn/products',
resource_type: 'image'
},
(error, result) => {
if (error) {
return reject(error);
}


    if (!result || !result.secure_url) {
      return reject(new Error('Cloudinary returned no image URL'));
    }

    resolve(result);
  }
);

streamifier.createReadStream(buffer).pipe(uploadStream);


});
};

// ==========================================
// CREATE PRODUCT
// ==========================================
exports.createProduct = async (req, res) => {
let uploaded;

try {
const { name, description, price, category, stock } = req.body;


// Validate required fields
if (
  !name?.trim() ||
  !description?.trim() ||
  price === undefined ||
  price === '' ||
  !category?.trim() ||
  stock === undefined ||
  stock === ''
) {
  return res.status(400).json({
    message: 'Please provide name, description, price, category and stock'
  });
}

// Validate image
if (!req.file?.buffer && !req.body.imageUrl?.trim()) {
  return res.status(400).json({
    message: 'Please select an image file or provide an imageUrl'
  });
}

if (req.file && !req.file.mimetype?.startsWith('image/')) {
  return res.status(400).json({
    message: 'Please upload a valid image file'
  });
}

// Validate price and stock
const numericPrice = Number(price);
const numericStock = Number(stock);
const rawOriginal = req.body.originalPrice ?? req.body.mrp;
const numericOriginalPrice =
  rawOriginal !== undefined && rawOriginal !== '' ? Number(rawOriginal) : 0;

if (!Number.isFinite(numericPrice) || numericPrice < 0) {
  return res.status(400).json({
    message: 'Price must be a non-negative number'
  });
}

if (!Number.isFinite(numericOriginalPrice) || numericOriginalPrice < 0) {
  return res.status(400).json({
    message: 'Original price must be a non-negative number'
  });
}

if (!Number.isInteger(numericStock) || numericStock < 0) {
  return res.status(400).json({
    message: 'Stock must be a non-negative integer'
  });
}

    // Upload image
    let imageUrl = req.body.imageUrl?.trim() || '';
    let imagePublicId = '';

    if (req.file?.buffer) {
      if (!cloudinary.isConfigured()) {
        return res.status(503).json({
          message: 'Cloudinary is not configured on the server. Provide an imageUrl or configure Cloudinary credentials.'
        });
      }
      uploaded = await uploadToCloudinary(req.file.buffer);
      imageUrl = uploaded.secure_url;
      imagePublicId = uploaded.public_id;
    }

    const galleryImages = parseGalleryImages(req.body.images, imageUrl);

    // Save product
    const product = await Product.create({
      name: name.trim(),
      description: description.trim(),
      price: numericPrice,
      originalPrice: numericOriginalPrice,
      category: category.trim(),
      stock: numericStock,
      imageUrl,
      images: galleryImages,
      image: {
        url: imageUrl,
        public_id: imagePublicId
      }
    });

return res.status(201).json({
  message: 'Product created successfully',
  product
});


} catch (error) {
console.error('Create product error:', error.message);

// Remove newly uploaded image if saving fails
if (uploaded?.public_id && cloudinary.isConfigured()) {
  try {
    await cloudinary.uploader.destroy(uploaded.public_id);
  } catch (cleanupError) {
    console.error('Image cleanup error:', cleanupError.message);
  }
}

if (error.http_code === 403) {
  return res.status(502).json({
    message: 'Cloudinary rejected the image upload',
    http_code: 403
  });
}

return res.status(500).json({
  message: 'Failed to create product'
});


}
};

// ==========================================
// GET ALL PRODUCTS
// ==========================================
exports.getProducts = async (req, res) => {
try {
const filter = {};
if (req.query.search?.trim()) {
  const escaped = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(escaped, 'i');
  filter.$or = [{ name: regex }, { description: regex }, { category: regex }];
}
if (req.query.category?.trim() && req.query.category.trim().toLowerCase() !== 'all') {
  const escapedCat = req.query.category.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  filter.category = new RegExp(`^${escapedCat}$`, 'i');
}

const minPrice = req.query.minPrice !== undefined && req.query.minPrice !== '' ? Number(req.query.minPrice) : null;
const maxPrice = req.query.maxPrice !== undefined && req.query.maxPrice !== '' ? Number(req.query.maxPrice) : null;
if (Number.isFinite(minPrice) || Number.isFinite(maxPrice)) {
  filter.price = {};
  if (Number.isFinite(minPrice)) filter.price.$gte = Math.max(0, minPrice);
  if (Number.isFinite(maxPrice)) filter.price.$lte = Math.max(0, maxPrice);
}

if (req.query.inStock === 'true' || req.query.inStock === '1') {
  filter.stock = { $gt: 0 };
}

const sortMap = {
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  newest: { createdAt: -1 }
};
const sortParam = (req.query.sort || 'newest').trim();
const sortBy = sortMap[sortParam] || { createdAt: -1 };

const products = await Product.find(filter).sort(sortBy).lean();

const productIds = products.map((p) => p._id);
const [reviewStats, orderStats] = productIds.length
  ? await Promise.all([
      Review.aggregate([
        { $match: { productId: { $in: productIds } } },
        {
          $group: {
            _id: '$productId',
            avgRating: { $avg: '$rating' },
            numReviews: { $sum: 1 }
          }
        }
      ]),
      Order.aggregate([
        { $match: { status: { $ne: 'Cancelled' } } },
        { $unwind: '$items' },
        { $match: { 'items.productId': { $in: productIds } } },
        {
          $group: {
            _id: '$items.productId',
            soldCount: { $sum: { $ifNull: ['$items.qty', 1] } }
          }
        }
      ])
    ])
  : [[], []];

const statsById = new Map(
  reviewStats.map((stat) => [
    String(stat._id),
    {
      rating: Number(stat.avgRating.toFixed(1)),
      numReviews: stat.numReviews
    }
  ])
);

const salesById = new Map(
  orderStats.map((stat) => [String(stat._id), Number(stat.soldCount || 0)])
);

let enriched = products.map((p) => {
  const stats = statsById.get(String(p._id)) || { rating: 0, numReviews: 0 };
  const soldCount = salesById.get(String(p._id)) || 0;
  const popularityScore = soldCount * 3 + stats.numReviews * 2 + stats.rating;
  return {
    ...p,
    ...(stats.numReviews > 0 ? stats : {}),
    soldCount,
    popularityScore
  };
});

const minRating = req.query.minRating !== undefined && req.query.minRating !== '' ? Number(req.query.minRating) : null;
if (Number.isFinite(minRating) && minRating > 0) {
  enriched = enriched.filter((p) => Number(p.rating || 0) >= minRating);
}

if (sortParam === 'popular' || sortParam === 'popularity') {
  enriched.sort(
    (a, b) =>
      b.popularityScore - a.popularityScore ||
      Number(b.rating || 0) - Number(a.rating || 0) ||
      new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
} else if (sortParam === 'rating' || sortParam === 'rating_desc') {
  enriched.sort(
    (a, b) =>
      Number(b.rating || 0) - Number(a.rating || 0) ||
      Number(b.numReviews || 0) - Number(a.numReviews || 0) ||
      new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
}

return res.status(200).json(enriched);


} catch (error) {
console.error('Get products error:', error.message);

return res.status(500).json({
  message: 'Failed to retrieve products'
});

}
};

// ==========================================
// GET SINGLE PRODUCT
// ==========================================
exports.getProductById = async (req, res) => {
try {
const product = await Product.findById(req.params.id);


if (!product) {
  return res.status(404).json({
    message: 'Product not found'
  });
}

return res.status(200).json(product);


} catch (error) {
console.error('Get product error:', error.message);

if (error.name === 'CastError') {
  return res.status(400).json({
    message: 'Invalid product ID'
  });
}

return res.status(500).json({
  message: 'Failed to retrieve product'
});


}
};

// ==========================================
// UPDATE PRODUCT
// Supports text fields and optional image replacement
// ==========================================
exports.updateProduct = async (req, res) => {
let uploaded;
let saved = false;

try {
const product = await Product.findById(req.params.id);

if (!product) {
  return res.status(404).json({
    message: 'Product not found'
  });
}

// Save the old image details before making changes
const oldPublicId =
  product.image?.public_id || product.imagePublicId || '';

// Update text fields only when supplied
if (req.body.name !== undefined) {
  if (!req.body.name.trim()) {
    return res.status(400).json({
      message: 'Product name cannot be empty'
    });
  }

  product.name = req.body.name.trim();
}

if (req.body.description !== undefined) {
  product.description = req.body.description.trim();
}

if (req.body.category !== undefined) {
  product.category = req.body.category.trim();
}

// Validate and update price
if (req.body.price !== undefined) {
  const price = Number(req.body.price);

  if (
    req.body.price === '' ||
    !Number.isFinite(price) ||
    price < 0
  ) {
    return res.status(400).json({
      message: 'Price must be a non-negative number'
    });
  }

  product.price = price;
}

const rawOriginalUpdate = req.body.originalPrice ?? req.body.mrp;
if (rawOriginalUpdate !== undefined) {
  const orig = rawOriginalUpdate === '' ? 0 : Number(rawOriginalUpdate);
  if (!Number.isFinite(orig) || orig < 0) {
    return res.status(400).json({
      message: 'Original price must be a non-negative number'
    });
  }
  product.originalPrice = orig;
}

// Validate and update stock
if (req.body.stock !== undefined) {
  const stock = Number(req.body.stock);

  if (
    req.body.stock === '' ||
    !Number.isInteger(stock) ||
    stock < 0
  ) {
    return res.status(400).json({
      message: 'Stock must be a non-negative integer'
    });
  }

  product.stock = stock;
}

// Replace image only if a new file is supplied
if (req.file) {
  if (!req.file.buffer) {
    return res.status(400).json({
      message: 'Image file could not be read'
    });
  }

  if (!req.file.mimetype?.startsWith('image/')) {
    return res.status(400).json({
      message: 'Please upload a valid image file'
    });
  }

  if (!cloudinary.isConfigured()) {
    return res.status(503).json({
      message: 'Cloudinary is not configured on the server. Provide an imageUrl or configure Cloudinary credentials.'
    });
  }

  uploaded = await uploadToCloudinary(req.file.buffer);

  // Update URL fields
  product.imageUrl = uploaded.secure_url;
  product.image = {
    url: uploaded.secure_url,
    public_id: uploaded.public_id
  };
} else if (req.body.imageUrl !== undefined) {
  product.imageUrl = req.body.imageUrl;
  product.image = {
    url: req.body.imageUrl,
    public_id: product.image?.public_id || ''
  };
}

if (req.body.images !== undefined) {
  product.images = parseGalleryImages(req.body.images, product.imageUrl);
} else if (product.imageUrl && (!Array.isArray(product.images) || product.images.length === 0)) {
  product.images = [product.imageUrl];
}

// Save changes to MongoDB
await product.save();
saved = true;

// Delete the old Cloudinary image only after saving succeeds
if (
  cloudinary.isConfigured() &&
  uploaded?.public_id &&
  oldPublicId &&
  oldPublicId !== uploaded.public_id
) {
  try {
    await cloudinary.uploader.destroy(oldPublicId);
  } catch (cleanupError) {
    console.error(
      'Old image cleanup error:',
      cleanupError.message
    );
  }
}

return res.status(200).json({
  message: 'Product updated successfully',
  product
});


} catch (error) {
console.error('Update product error:', error.message);

// If the database update failed, remove the newly uploaded image
if (!saved && uploaded?.public_id && cloudinary.isConfigured()) {
  try {
    await cloudinary.uploader.destroy(uploaded.public_id);
  } catch (cleanupError) {
    console.error(
      'New image cleanup error:',
      cleanupError.message
    );
  }
}

if (error.name === 'CastError') {
  return res.status(400).json({
    message: 'Invalid product ID'
  });
}

if (error.http_code === 403) {
  return res.status(502).json({
    message: 'Cloudinary rejected the image upload',
    http_code: 403
  });
}

return res.status(500).json({
  message: 'Failed to update product'
});


}
};

// ==========================================
// DELETE PRODUCT
// ==========================================
exports.deleteProduct = async (req, res) => {
try {
const product = await Product.findById(req.params.id);

if (!product) {
  return res.status(404).json({
    message: 'Product not found'
  });
}

// Delete product from MongoDB
await Product.deleteOne({ _id: product._id });

// Remove associated Cloudinary image if a public ID exists
const publicId =
  product.image?.public_id || product.imagePublicId || '';

if (publicId && cloudinary.isConfigured()) {
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (cleanupError) {
    console.error(
      'Cloudinary image deletion error:',
      cleanupError.message
    );
  }
}

return res.status(200).json({
  message: 'Product deleted successfully',
  productId: product._id
});


} catch (error) {
console.error('Delete product error:', error.message);


if (error.name === 'CastError') {
  return res.status(400).json({
    message: 'Invalid product ID'
  });
}

return res.status(500).json({
  message: 'Failed to delete product'
});


}
}; 


// ==========================================
// GET PRODUCT REVIEWS
// ==========================================
exports.getProductReviews = async (req, res) => {
  try {
    const reviews = await Review.find({ productId: req.params.id }).sort({ createdAt: -1 });
    return res.status(200).json(reviews);
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid product ID' });
    }
    return res.status(500).json({ message: 'Failed to retrieve reviews' });
  }
};

// ==========================================
// CREATE PRODUCT REVIEW
// ==========================================
exports.createProductReview = async (req, res) => {
  try {
    const { rating, comment } = req.body;
    const numericRating = Number(rating);

    if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5' });
    }
    if (!comment || !comment.trim()) {
      return res.status(400).json({ message: 'Please provide a review comment' });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const alreadyReviewed = await Review.findOne({
      productId: product._id,
      userId: req.user._id
    });
    if (alreadyReviewed) {
      return res.status(400).json({ message: 'You have already reviewed this product' });
    }

    const review = await Review.create({
      productId: product._id,
      userId: req.user._id,
      name: req.user.name || 'Customer',
      rating: Math.round(numericRating),
      comment: comment.trim()
    });

    return res.status(201).json({ message: 'Review added successfully', review });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid product ID' });
    }
    return res.status(500).json({ message: 'Failed to submit review' });
  }
};
