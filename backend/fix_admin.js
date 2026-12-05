const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

mongoose.connect('mongodb://localhost:27017/shopturn-mern').then(async () => {
  const userSchema = new mongoose.Schema({
    name: String,
    email: { type: String, unique: true },
    password: String,
    role: { type: String, default: 'user' },
    otp: String,
    otpExpires: Date
  });
  const User = mongoose.model('User', userSchema);
  
  const existing = await User.findOne({ email: 'admin@shopturn.com' });
  if (existing) {
    console.log('Found existing user:', JSON.stringify({ email: existing.email, role: existing.role, _id: existing._id }));
    const salt = await bcrypt.genSalt(10);
    const hashed = await bcrypt.hash('Admin@123', salt);
    existing.password = hashed;
    existing.role = 'admin';
    await existing.save();
    console.log('Updated password and role to admin');
  } else {
    console.log('User not found - creating new admin user');
    const salt = await bcrypt.genSalt(10);
    const hashed = await bcrypt.hash('Admin@123', salt);
    const newUser = await User.create({
      name: 'Admin',
      email: 'admin@shopturn.com',
      password: hashed,
      role: 'admin'
    });
    console.log('Created admin user:', JSON.stringify({ email: newUser.email, role: newUser.role, _id: newUser._id }));
  }
  await mongoose.disconnect();
  console.log('Done');
}).catch(err => {
  console.error('DB error:', err);
  process.exit(1);
});
