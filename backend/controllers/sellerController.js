const SellerProfile = require("../models/SellerProfile");
const Order = require("../models/Order");
const Product = require("../models/Product");

// @desc    Submit seller verification
// @route   POST /api/seller/verify
// @access  Private (Seller)
exports.submitVerification = async (req, res) => {
  try {
    const {
      businessName,
      cnic,
      shopDescription,
      bankDetails,
      cnicImages,
      selfie,
    } = req.body;

    const cnicImagesArray = Array.isArray(cnicImages) ? cnicImages : [];
    const selfieImage = selfie || null;

    let profile = await SellerProfile.findOne({ userId: req.user._id });

    if (profile) {
      // Update existing
      profile.businessName = businessName;
      profile.cnic = cnic;
      profile.cnicImages = cnicImagesArray.length
        ? cnicImagesArray
        : profile.cnicImages;
      profile.selfieImage = selfieImage || profile.selfieImage;
      profile.shopDescription = shopDescription;
      profile.bankDetails = bankDetails;
      profile.verificationStatus = "pending";
      await profile.save();
    } else {
      // Create new
      profile = await SellerProfile.create({
        userId: req.user._id,
        businessName,
        cnic,
        cnicImages: cnicImagesArray,
        selfieImage,
        shopDescription,
        bankDetails,
        verificationStatus: "pending",
      });
    }

    res.status(200).json({
      success: true,
      message: "Verification submitted successfully",
      data: { profile },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get seller dashboard
// @route   GET /api/seller/dashboard
// @access  Private (Seller)
exports.getSellerDashboard = async (req, res) => {
  try {
    const sellerId = req.user._id;

    // Get orders
    const orders = await Order.find({
      "items.sellerId": sellerId,
    });

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const todayOrders = orders.filter((o) => o.createdAt >= todayStart);

    // Calculate revenue
    const totalRevenue = orders.reduce((sum, order) => {
      const sellerItems = order.items.filter(
        (item) => item.sellerId.toString() === sellerId.toString()
      );
      return (
        sum +
        sellerItems.reduce((itemSum, item) => item.price * item.quantity, 0)
      );
    }, 0);

    // Get products
    const products = await Product.find({ sellerId });
    const activeProducts = products.filter((p) => p.status === "active");

    const analytics = {
      orders: {
        total: orders.length,
        today: todayOrders.length,
        pending: orders.filter((o) => o.orderStatus === "pending").length,
      },
      revenue: {
        total: totalRevenue,
        today: todayOrders.reduce((sum, o) => sum + o.totalAmount, 0),
      },
      products: {
        total: products.length,
        active: activeProducts.length,
      },
    };

    res.status(200).json({
      success: true,
      data: { analytics },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get seller orders
// @route   GET /api/seller/orders
// @access  Private (Seller)
exports.getSellerOrders = async (req, res) => {
  try {
    const { page = 1, limit = 20, status } = req.query;

    const filter = { "items.sellerId": req.user._id };
    if (status) filter.orderStatus = status;

    const skip = (page - 1) * limit;

    const orders = await Order.find(filter)
      .populate("buyerId", "name email phone")
      .sort("-createdAt")
      .skip(skip)
      .limit(Number(limit));

    const total = await Order.countDocuments(filter);

    res.status(200).json({
      success: true,
      data: {
        orders,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Update order status
// @route   PUT /api/seller/orders/:id/status
// @access  Private (Seller)
exports.updateOrderStatus = async (req, res) => {
  try {
    const { status, note } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    // Check if seller is involved
    const hasSeller = order.items.some(
      (item) => item.sellerId.toString() === req.user._id.toString()
    );

    if (!hasSeller) {
      return res.status(403).json({
        success: false,
        message: "Not authorized",
      });
    }

    order.orderStatus = status;
    order.statusHistory.push({
      status,
      timestamp: new Date(),
      note,
    });

    if (status === "delivered") {
      order.deliveredAt = new Date();
    }

    await order.save();

    res.status(200).json({
      success: true,
      message: "Order status updated",
      data: { order },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
