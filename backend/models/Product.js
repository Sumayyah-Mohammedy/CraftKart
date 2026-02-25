const mongoose = require("mongoose");
const slugify = require("slugify");

const variantSchema = new mongoose.Schema({
  sku: String,
  size: String,
  color: String,
  price: Number,
  stock: { type: Number, default: 0 },
});

const productSchema = new mongoose.Schema(
  {
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      required: [true, "Product title is required"],
      trim: true,
    },
    slug: {
      type: String,
      unique: true,
    },
    description: {
      type: String,
      required: [true, "Product description is required"],
    },
    category: {
      type: String,
      required: true,
      enum: [
        "Fashion",
        "Kitchenware",
        "Accessories",
        "Home Decor",
        "Jewellery",
        "Personal Care",
        "Stationary",
        "Others"
      ],
    },
    price: {
      type: Number,
      required: [true, "Price is required"],
      min: 0,
    },
    images: [
      {
        type: String,
        required: true,
      },
    ],
    variants: [variantSchema],
    stock: {
      type: Number,
      default: 0,
      min: 0,
    },
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    reviewsCount: {
      type: Number,
      default: 0,
    },
    soldCount: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ["draft", "active", "inactive", "outofstock"],
      default: "draft",
    },
    features: [String],
    tags: [String],
  },
  {
    timestamps: true,
  }
);

// Generate slug before saving
productSchema.pre("save", function (next) {
  if (this.isModified("title")) {
    this.slug =
      slugify(this.title, { lower: true, strict: true }) + "-" + Date.now();
  }
  next();
});

// Update stock status
productSchema.pre("save", function (next) {
  if (this.stock === 0) {
    this.status = "outofstock";
  }
  next();
});

module.exports = mongoose.model("Product", productSchema);
