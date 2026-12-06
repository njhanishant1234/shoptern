const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./model/user');
const { getMongoUri } = require('./config/db');

async function resetAdminPassword() {
  try {
    const mongoUri = getMongoUri();
    if (!mongoUri) {
      throw new Error('MONGO_URI (or MONGODB_URI) environment variable is not configured');
    }
    await mongoose.connect(mongoUri);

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