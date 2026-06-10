import { v2 as cloudinary } from 'cloudinary';
import dotenv from 'dotenv';
import fs from 'fs';

dotenv.config();

const isCloudinaryConfigured = 
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET;

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
  });
  console.log('Cloudinary has been successfully configured.');
} else {
  console.log('Cloudinary credentials missing in .env. Falling back to local disk storage for image uploads.');
}

/**
 * Upload a local file to Cloudinary
 * @param {string} filePath - Absolute or relative path to the local file
 * @returns {Promise<string|null>} - Secure URL from Cloudinary or null if failed/not configured
 */
export const uploadToCloudinary = async (filePath) => {
  if (!isCloudinaryConfigured) {
    return null;
  }
  
  try {
    const result = await cloudinary.uploader.upload(filePath, {
      folder: 'examhub_avatars',
      transformation: [{ width: 300, height: 300, crop: 'limit' }]
    });
    
    // Clean up local temp file after uploading to Cloudinary
    fs.unlink(filePath, (err) => {
      if (err) console.error('Failed to delete temp file:', err);
    });
    
    return result.secure_url;
  } catch (error) {
    console.error('Cloudinary upload error:', error);
    return null;
  }
};

export default cloudinary;
