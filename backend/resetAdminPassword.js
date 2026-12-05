require('dotenv').config();

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./model/user');

async function resetAdminPassword() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const email = 'nishant@gmail.com';
    const newPassword = 'Shopturn@2026!';

    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Find the administrator account
    const user = await User.findOne({ email });

    if (!user) {
      console.log('User not found:', email);
      return;
    }

    // Update the password and administrator role
    user.password = hashedPassword;
    user.role = 'admin';

    // Save the updated account
    await user.save();

    console.log('Administrator password updated successfully!');
    console.log('Email:', user.email);
    console.log('Role:', user.role);

  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await mongoose.disconnect();
  }
}

resetAdminPassword();