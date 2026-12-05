const cloudinary = require('cloudinary').v2;
const path = require('path');
require('dotenv').config({
path: path.resolve(__dirname, '../.env')
});

// Read Cloudinary credentials
const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

// Validate credentials
if (!cloudName || !apiKey || !apiSecret) {
throw new Error(
'Cloudinary credentials are missing. Check backend/.env'
);
}

// Configure Cloudinary
cloudinary.config({
cloud_name: cloudName,
api_key: apiKey,
api_secret: apiSecret,
secure: true
});
cloudinary.api.ping()
  .then(result => {
    console.log('Cloudinary connection successful:', result);
  })
  .catch(error => {
    console.error('Cloudinary connection failed:', {
      message: error.message,
      http_code: error.http_code,
      details: error.error
    });
  });

// Log configuration status without exposing secrets
console.log('Cloudinary configuration loaded:', {
  cloudNameLoaded: Boolean(cloudName),
  apiKeyLoaded: Boolean(apiKey),
  apiSecretLoaded: Boolean(apiSecret)
});


module.exports = cloudinary;
