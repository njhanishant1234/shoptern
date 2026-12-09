
const Order = require('../model/order');
const Product = require('../model/product');
const sendEmail = require('../utils/sendemail');

// ==========================================
// CREATE ORDER
// POST /api/order
// ==========================================
const addOrderItems = async (req, res) => {
  try {
    let {
      items,
      totalAmount,
      address,
      shippingAddress,
      paymentId,
      promoCode
    } = req.body;

    console.log('ORDER BODY:', JSON.stringify(req.body, null, 2));

    // Support both address and shippingAddress
    address = shippingAddress || address;

    // Parse items if sent as a JSON string
    if (typeof items === 'string') {
      try {
        items = JSON.parse(items);
      } catch {
        return res.status(400).json({
          message: 'Invalid items format'
        });
      }
    }

    // Parse address if sent as a JSON string
    if (typeof address === 'string') {
      try {
        address = JSON.parse(address);
      } catch {
        return res.status(400).json({
          message: 'Invalid address format'
        });
      }
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        message: 'No order items provided'
      });
    }

    if (!address || typeof address !== 'object') {
      return res.status(400).json({
        message: 'Shipping address is required'
      });
    }

    const normalizedAddress = {
      fullName:
        address.fullName ||
        address.name ||
        req.user.name ||
        'Customer',

      street:
        address.street ||
        address.address ||
        address.streetAddress ||
        'Main Street',

      city: address.city || '',

      postalCode:
        address.postalCode ||
        address.zipCode ||
        address.pin ||
        '',

      country: address.country || 'India'
    };

    if (!normalizedAddress.city || !normalizedAddress.postalCode) {
      return res.status(400).json({
        message: 'City and postal code are required in shipping address'
      });
    }

    // Validate products, stock, and quantities
    const normalizedItems = [];
    const decrementedItems = [];
    let calculatedTotal = 0;

    const rollbackStock = async () => {
      for (const entry of decrementedItems) {
        try {
          await Product.updateOne(
            { _id: entry.productId },
            { $inc: { stock: entry.qty } }
          );
        } catch (rollbackErr) {
          console.error('Stock rollback error:', rollbackErr.message);
        }
      }
    };

    try {
      for (const item of items) {
        const productId = item.productId || item._id || item.id;
        const quantity = Number(item.quantity ?? item.qty ?? 1);

        if (!productId) {
          await rollbackStock();
          return res.status(400).json({
            message: 'Each order item must contain a productId'
          });
        }

        if (!Number.isInteger(quantity) || quantity <= 0) {
          await rollbackStock();
          return res.status(400).json({
            message: 'Product quantity must be a positive integer'
          });
        }

        // Retrieve product and atomically reserve stock
        const product = await Product.findOneAndUpdate(
          { _id: productId, stock: { $gte: quantity } },
          { $inc: { stock: -quantity } },
          { new: true }
        );

        if (!product) {
          await rollbackStock();
          const existing = await Product.findById(productId);
          if (!existing) {
            return res.status(404).json({
              message: `Product not found: ${productId}`
            });
          }
          return res.status(400).json({
            message: `Insufficient stock for ${existing.name}. Available: ${existing.stock}`
          });
        }

        decrementedItems.push({ productId: product._id, qty: quantity });

        // Use the database price instead of trusting the client
        const price = Number(product.price);

        if (!Number.isFinite(price) || price < 0) {
          await rollbackStock();
          return res.status(400).json({
            message: `Invalid price for product ${productId}`
          });
        }

        normalizedItems.push({
          productId: product._id,
          qty: quantity,
          price
        });

        calculatedTotal += price * quantity;
      }

      // Use the calculated product total and apply valid promo code if provided
      const normalizedPromo = String(promoCode || '').trim().toUpperCase();
      if (normalizedPromo === 'WELCOME') {
        calculatedTotal = calculatedTotal * 0.85;
      }
      calculatedTotal = Number(calculatedTotal.toFixed(2));

      const order = new Order({
        userId: req.user._id,
        items: normalizedItems,
        totalAmount: calculatedTotal,
        address: normalizedAddress,
        paymentId: paymentId || '',
        status: 'Pending'
      });

      var createdOrder = await order.save();
    } catch (innerError) {
      await rollbackStock();
      throw innerError;
    }

    // Send confirmation email without failing order creation
    try {
      if (req.user.email) {
        const message = `
          <h2>Shopturn Order Confirmation</h2>
          <p>Hello ${normalizedAddress.fullName},</p>
          <p>Your order has been placed successfully.</p>
          <p><strong>Order ID:</strong> ${createdOrder._id}</p>
          <p><strong>Total Amount:</strong> ₹${calculatedTotal.toFixed(2)}</p>
          <p><strong>Payment ID:</strong> ${paymentId || 'N/A'}</p>
          <p><strong>Shipping Address:</strong>
            ${normalizedAddress.street},
            ${normalizedAddress.city},
            ${normalizedAddress.postalCode},
            ${normalizedAddress.country}
          </p>
          <p>Thank you for shopping with Shopturn!</p>
        `;

        await sendEmail({
          email: req.user.email,
          subject: 'Shopturn - Order Confirmation',
          message
        });
      }
    } catch (emailError) {
      console.error(
        'Order confirmation email error:',
        emailError.message
      );
    }

    // Return the saved order
    return res.status(201).json({
      message: 'Order created successfully',
      order: createdOrder
    });

  } catch (error) {
    console.error('Create order error:', error);

    const statusCode =
      error.name === 'ValidationError' ||
      error.name === 'CastError'
        ? 400
        : 500;

    return res.status(statusCode).json({
      message: error.message
    });
  }
};


// ==========================================
// GET MY ORDERS
// GET /api/order/myorders
// ==========================================
const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({
      userId: req.user._id
    })
      .populate('items.productId', 'name imageUrl image price')
      .sort({ createdAt: -1 });

    res.status(200).json(orders);
  } catch (error) {
    console.error('Get orders error:', error);

    res.status(500).json({
      message: 'Failed to fetch orders',
      error: error.message
    });
  }
};

// ==========================================
// GET ALL ORDERS (ADMIN)
// GET /api/order
// ==========================================
const getOrders = async (req, res) => {
  try {
    const orders = await Order.find({})
      .populate('userId', 'name email')
      .populate('items.productId', 'name imageUrl image price')
      .sort({ createdAt: -1 });

    return res.status(200).json(orders);

  } catch (error) {
    console.error('Get all orders error:', error);

    return res.status(500).json({
      message: error.message
    });
  }
};


// ==========================================
// UPDATE ORDER STATUS (ADMIN)
// PUT /api/order/:id/status
// ==========================================
const updateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;

    const allowedStatuses = [
      'Pending',
      'Processing',
      'Shipped',
      'Delivered',
      'Cancelled'
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: 'Invalid order status',
        allowedStatuses
      });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        message: 'Order not found'
      });
    }

    order.status = status;

    const updatedOrder = await order.save();

    return res.status(200).json(updatedOrder);

  } catch (error) {
    console.error('Update order status error:', error);

    const statusCode =
      error.name === 'CastError' ? 400 : 500;

    return res.status(statusCode).json({
      message: error.message
    });
  }
};


module.exports = {
  addOrderItems,
  getMyOrders,
  getOrders,
  updateOrderStatus
};


