import crypto from 'crypto';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import User from '../src/models/User.js';
import { connectDB, disconnectDB } from '../src/config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const HAS_LETTER_REGEX = /[a-zA-Z]/;
const HAS_DIGIT_REGEX = /[0-9]/;

async function rotateAdminPassword() {
  const targetEmail = (process.env.ADMIN_EMAIL || 'admin@decora.com').trim().toLowerCase();
  const explicitPassword = process.env.ADMIN_PASSWORD || process.argv[2] || '';

  let passwordToSet;

  if (explicitPassword) {
    if (explicitPassword.length < 8) {
      console.error('[SECURITY ERROR] Password must be at least 8 characters long.');
      process.exit(1);
    }
    if (Buffer.byteLength(explicitPassword, 'utf8') > 72) {
      console.error('[SECURITY ERROR] Password cannot exceed 72 bytes.');
      process.exit(1);
    }
    if (!HAS_LETTER_REGEX.test(explicitPassword)) {
      console.error('[SECURITY ERROR] Password must contain at least one letter.');
      process.exit(1);
    }
    if (!HAS_DIGIT_REGEX.test(explicitPassword)) {
      console.error('[SECURITY ERROR] Password must contain at least one digit.');
      process.exit(1);
    }
    passwordToSet = explicitPassword;
  } else {
    // Generate cryptographically strong random password if none supplied
    passwordToSet = crypto.randomBytes(32).toString('hex') + 'A1!';
  }

  try {
    await connectDB();

    let admin = await User.findOne({ email: targetEmail }).select('+password');
    if (!admin) {
      console.log(`[SECURITY] Account '${targetEmail}' not found. Provisioning new administrator...`);
      admin = new User({
        email: targetEmail,
        fullName: 'Decora Admin',
        role: 'admin',
        isActive: true,
      });
    } else {
      // Ensure role is admin
      admin.role = 'admin';
    }

    admin.password = passwordToSet;
    admin.tokenVersion = (admin.tokenVersion || 0) + 1;
    admin.refreshTokenHash = undefined;

    await admin.save();

    console.log('[SECURITY] Administrator credential updated and securely rotated in database.');
    console.log(`[SECURITY] Account: ${admin.email} (Role: ${admin.role}, Active: ${admin.isActive})`);
    if (explicitPassword) {
      console.log('[SECURITY] Provided password meets security policy and was successfully hashed with bcrypt.');
    } else {
      console.log('[SECURITY] An unrecoverable random credential was generated and hashed. Set ADMIN_PASSWORD to define a known credential.');
    }

    await disconnectDB();
  } catch (error) {
    console.error('[SECURITY ERROR] Failed to rotate administrator credential:', error.message);
    try {
      await disconnectDB();
    } catch {}
    process.exit(1);
  }
}

rotateAdminPassword();
