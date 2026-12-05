const Razorpay = require('razorpay');
const crypto = require('crypto');

const getPaymentConfig = (req, res) => {
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  return res.status(200).json({
    enabled: Boolean(keyId && keySecret),
    keyId: keyId && keySecret ? keyId : ''
  });
};

const createOrder = async (req, res) => {
  try {
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      return res.status(503).json({
        message: 'Razorpay is not configured on the server. Use Cash on Delivery or configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.'
      });
    }

    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ message: 'Valid payment amount is required' });
    }

    const instance = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });

    // Razorpay accepts amount in paise
    const options = {
      amount: Math.round(amount * 100),
      currency: 'INR',
    };

    const order = await instance.orders.create(options);
    if (!order) {
      return res.status(500).json({ message: 'Failed to create Razorpay order' });
    }
    return res.json(order);
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Payment order creation failed' });
  }
};

const verifyPayment = async (req, res) => {
  try {
    if (!process.env.RAZORPAY_KEY_SECRET) {
      return res.status(503).json({ message: 'Razorpay is not configured on the server' });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ message: 'Missing Razorpay verification fields' });
    }

    const sign = razorpay_order_id + '|' + razorpay_payment_id;
    const expectedSign = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(sign.toString())
      .digest('hex');

    if (razorpay_signature === expectedSign) {
      return res.status(200).json({ message: 'Payment verified successfully' });
    }
    return res.status(400).json({ message: 'Invalid signature sent!' });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Payment verification failed' });
  }
};

module.exports = { getPaymentConfig, createOrder, verifyPayment };
