const cloudinary = require('cloudinary').v2;
const path = require('path');
require('dotenv').config({
  path: path.resolve(__dirname, '../.env')
});

// Read Cloudinary credentials from environment variables
const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

const cloudinaryConfigured = Boolean(cloudName && apiKey && apiSecret);

if (cloudinaryConfigured) {
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true
  });
} else {
  console.warn(
    'Cloudinary credentials are not set. Server-side image upload/deletion is disabled until CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET are configured.'
  );
}

cloudinary.isConfigured = () => cloudinaryConfigured;

module.exports = cloudinary;
