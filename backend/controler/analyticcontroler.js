const Order = require('../model/order');
const Product = require('../model/product');
const User = require('../model/user');

const getAdminStats = async (req, res) => {
  try {
    const totalOrders = await Order.countDocuments({});
    const totalProducts = await Product.countDocuments({});
    const totalUsers = await User.countDocuments({ role: 'user' });

    const orders = await Order.find({ status: { $ne: 'Cancelled' } });
    const totalRevenue = Number(
      orders.reduce((acc, item) => acc + Number(item.totalAmount || 0), 0).toFixed(2)
    );

    res.json({ totalOrders, totalProducts, totalUsers, totalRevenue });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getAdminStats };
