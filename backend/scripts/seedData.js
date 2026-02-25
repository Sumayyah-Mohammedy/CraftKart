// PURPOSE: Create demo data for testing

const mongoose = require("mongoose");
const dotenv = require("dotenv");
const User = require("../models/User");
const Product = require("../models/Product");
const Order = require("../models/Order");
const SellerProfile = require("../models/SellerProfile");

dotenv.config();

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log(" MongoDB Connected");
  } catch (error) {
    console.error(" MongoDB Error:", error.message);
    process.exit(1);
  }
};

const seedData = async () => {
  try {
    console.log(" Starting data seeding...\n");

    // Clear existing data
    console.log("  Clearing existing data...");
    await User.deleteMany();
    await Product.deleteMany();
    await Order.deleteMany();
    await SellerProfile.deleteMany();
    console.log(" Data cleared\n");

    // Create Admin
    console.log("👤 Creating admin...");
    const admin = await User.create({
      name: "Admin User",
      email: "admin@shemarket.com",
      password: "Admin@123456",
      role: "admin",
      isVerified: true,
    });
    console.log(` Admin created: ${admin.email}\n`);

    // Create Buyers
    console.log("👥 Creating buyers...");
    const buyers = [];
    for (let i = 1; i <= 5; i++) {
      const buyer = await User.create({
        name: `Buyer ${i}`,
        email: `buyer${i}@example.com`,
        password: "Buyer@123",
        role: "buyer",
        // phone: `0312345678${i}`,
        phone: `0312345678${i % 10}`,
        addresses: [
          {
            street: `House ${i * 10}, Street ${i}`,
            city: "Karachi",
            state: "Sindh",
            postalCode: "75500",
            country: "Pakistan",
            isDefault: true,
          },
        ],
      });
      buyers.push(buyer);
    }
    console.log(` Created ${buyers.length} buyers\n`);

    // Create Sellers
    console.log("🏪 Creating sellers...");
    const sellers = [];
    for (let i = 1; i <= 10; i++) {
      const seller = await User.create({
        name: `Seller ${i}`,
        email: `seller${i}@example.com`,
        password: "Seller@123",
        role: "seller",
        // phone: `0323456789${i}`,
        phone: `0323456789${i % 10}`,
        isVerified: i <= 7, // First 7 are verified
      });
      sellers.push(seller);

      // Create seller profile
      await SellerProfile.create({
        userId: seller._id,
        businessName: `Business ${i}`,
        cnic: `12345-${String(i).padStart(7, "0")}-1`,
        cnicImages: [
          "https://via.placeholder.com/400x250?text=CNIC+Front",
          "https://via.placeholder.com/400x250?text=CNIC+Back",
        ],
        selfieImage: "https://via.placeholder.com/400x400?text=Selfie",
        shopDescription: `Quality products from Seller ${i}`,
        verificationStatus: i <= 7 ? "approved" : "pending",
        verifiedAt: i <= 7 ? new Date() : undefined,
        rating: 4 + Math.random(),
        totalSales: Math.floor(Math.random() * 100),
        totalRevenue: Math.floor(Math.random() * 100000),
      });
    }
    console.log(` Created ${sellers.length} sellers\n`);

    // Create Products
    console.log(" Creating products...");
    const categories = [
      "Fashion",
      "Beauty",
      "Handmade",
      "Home Decor",
      "Jewelry",
      "Food",
    ];
    const products = [];

    const verifiedSellers = sellers.slice(0, 7);

    for (let i = 0; i < 50; i++) {
      const seller = verifiedSellers[i % verifiedSellers.length];
      const category = categories[i % categories.length];
      const basePrice = 500 + Math.floor(Math.random() * 5000);

      const product = await Product.create({
        sellerId: seller._id,
        title: `${category} Product ${i + 1}`,
        description: `Beautiful ${category.toLowerCase()} product made with care. High quality and excellent craftsmanship.`,
        category,
        price: basePrice,
        images: [
          `https://via.placeholder.com/600x600?text=Product+${i + 1}`,
          `https://via.placeholder.com/600x600?text=Product+${i + 1}+Image+2`,
        ],
        variants: [
          {
            sku: `SKU-${i}-S`,
            size: "Small",
            color: "Red",
            price: basePrice,
            stock: Math.floor(Math.random() * 50) + 10,
          },
          {
            sku: `SKU-${i}-M`,
            size: "Medium",
            color: "Blue",
            price: basePrice + 200,
            stock: Math.floor(Math.random() * 50) + 10,
          },
        ],
        stock: Math.floor(Math.random() * 100) + 20,
        rating: 3 + Math.random() * 2,
        reviewsCount: Math.floor(Math.random() * 20),
        status: "active",
        soldCount: Math.floor(Math.random() * 50),
      });
      products.push(product);
    }
    console.log(` Created ${products.length} products\n`);

    // Create Orders
    console.log(" Creating orders...");
    for (let i = 0; i < 20; i++) {
      const buyer = buyers[i % buyers.length];
      const product = products[Math.floor(Math.random() * products.length)];
      const quantity = Math.floor(Math.random() * 3) + 1;
      const subtotal = product.price * quantity;
      const shippingCost = 200;
      const tax = subtotal * 0.17;
      const totalAmount = subtotal + shippingCost + tax;

      const statuses = [
        "pending",
        "confirmed",
        "packed",
        "shipped",
        "delivered",
      ];
      const orderStatus = statuses[Math.floor(Math.random() * statuses.length)];

      await Order.create({
        buyerId: buyer._id,
        items: [
          {
            productId: product._id,
            sellerId: product.sellerId,
            title: product.title,
            image: product.images[0],
            quantity,
            price: product.price,
          },
        ],
        shippingAddress: buyer.addresses[0],
        subtotal,
        shippingCost,
        tax,
        totalAmount,
        paymentMethod: Math.random() > 0.5 ? "card" : "cod",
        paymentStatus: "completed",
        orderStatus,
        statusHistory: [
          {
            status: orderStatus,
            timestamp: new Date(),
          },
        ],
        estimatedDelivery: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      });
    }
    console.log(" Created 20 orders\n");

    console.log(" Data seeding completed!\n");
    console.log(" Demo Accounts:");
    console.log("─────────────────────────────────");
    console.log("Admin:");
    console.log("  Email: admin@shemarket.com");
    console.log("  Password: Admin@123456\n");
    console.log("Verified Sellers (1-7):");
    console.log("  Email: seller1@example.com to seller7@example.com");
    console.log("  Password: Seller@123\n");
    console.log("Buyers (1-5):");
    console.log("  Email: buyer1@example.com to buyer5@example.com");
    console.log("  Password: Buyer@123");
    console.log("─────────────────────────────────\n");
  } catch (error) {
    console.error(" Seed Error:", error.message);
    process.exit(1);
  }
};

const runSeed = async () => {
  await connectDB();
  await seedData();
  mongoose.connection.close();
  console.log(" Database connection closed");
  process.exit(0);
};

runSeed();
