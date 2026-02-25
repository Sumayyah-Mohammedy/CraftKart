// ============================================
// FILE 1: backend/utils/stripe.js (CREATE THIS NEW FILE)
// Centralized Stripe instance
// ============================================
const Stripe = require('stripe');

// Load environment variables if not already loaded
require('dotenv').config();

const stripeKey = process.env.STRIPE_SECRET_KEY;

if (!stripeKey) {
  console.error('❌ STRIPE_SECRET_KEY is missing!');
  console.error('Current env variables:', Object.keys(process.env).filter(k => k.includes('STRIPE')));
  throw new Error('STRIPE_SECRET_KEY is not defined in environment variables');
}

// Initialize Stripe once - DO NOT use template literals
const stripe = new Stripe(stripeKey);

console.log('✅ Stripe initialized successfully');
console.log('Key starts with:', stripeKey.substring(0, 10) + '...');

module.exports = stripe;