const User = require('../model/user');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

// Generate JWT token
const generateToken = (id) => {
return jwt.sign(
{ id },
process.env.JWT_SECRET,
{ expiresIn: '30d' }
);
};

// Register new user
const registerUser = async (req, res) => {
try {
const { name, email, password } = req.body;

if (!name || !email || !password) {
  return res.status(400).json({
    message: 'Please provide name, email and password'
  });
}

const normalizedEmail = email.trim().toLowerCase();

const userExists = await User.findOne({
  email: normalizedEmail
});

if (userExists) {
  return res.status(400).json({
    message: 'User already exists'
  });
}

const hashedPassword = await bcrypt.hash(password, 10);

const user = await User.create({
  name: name.trim(),
  email: normalizedEmail,
  password: hashedPassword
});

const token = generateToken(user._id);

return res.status(201).json({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  token
});

} catch (error) {
console.error('Registration error:', error.message);

return res.status(500).json({
  message: 'Server error during registration'
});

}
};

// Login existing user
const loginUser = async (req, res) => {
try {
const { email, password } = req.body;

if (!email || !password) {
  return res.status(400).json({
    message: 'Please enter email and password'
  });
}

const user = await User.findOne({
  email: email.trim().toLowerCase()
});

if (!user) {
  return res.status(401).json({
    message: 'Invalid email or password'
  });
}

const isBcryptHash = /^\$2[aby]\$/.test(user.password || '');
let passwordMatch = false;

if (isBcryptHash) {
  passwordMatch = await bcrypt.compare(
    password,
    user.password
  );
} else if (password === user.password) {
  // Auto-upgrade manually inserted plain-text password to a bcrypt hash
  const hashedPassword = await bcrypt.hash(password, 10);
  await User.updateOne({ _id: user._id }, { $set: { password: hashedPassword } });
  passwordMatch = true;
}

if (!passwordMatch) {
  return res.status(401).json({
    message: 'Invalid email or password'
  });
}

const token = generateToken(user._id);

return res.status(200).json({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  token
});

} catch (error) {
console.error('Login error:', error.message);

return res.status(500).json({
  message: 'Server error during login'
});

}
};

// Get all users (admin only; protection is applied in authRoutes.js)
const getUsers = async (req, res) => {
try {
const users = await User.find({}).select('-password');

return res.status(200).json(users);

} catch (error) {
console.error('Get users error:', error.message);

return res.status(500).json({
  message: 'Server error while fetching users'
});

}
};

// Export controller functions
module.exports = {
registerUser,
loginUser,
getUsers,
};
