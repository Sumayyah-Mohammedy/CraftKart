const mongoose = require("mongoose");

const sellerProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    businessName: {
      type: String,
      required: true,
    },
    cnic: {
      type: String,
      required: true,
    },
    cnicImages: [
      {
        type: String,
      },
    ],
    selfieImage: String,
    businessDocuments: [String],
    shopDescription: String,
    bankDetails: {
      bankName: String,
      accountTitle: String,
      accountNumber: String,
      iban: String,
    },
    verificationStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    verifiedAt: Date,
    rejectionReason: String,
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    totalSales: {
      type: Number,
      default: 0,
    },
    totalRevenue: {
      type: Number,
      default: 0,
    },
    totalProducts: {
      type: Number,
      default: 0,
    },
    responseTime: String, // e.g., "2 hours"
    shippingPolicy: String,
    returnPolicy: String,
    socialLinks: {
      facebook: String,
      instagram: String,
      whatsapp: String,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("SellerProfile", sellerProfileSchema);
