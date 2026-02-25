const User = require("../models/User");
const SellerProfile = require("../models/SellerProfile");
const Order = require("../models/Order");
const Product = require("../models/Product");

// @desc    Get all users
// @route   GET /api/admin/users
// @access  Private (Admin)
exports.getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 20, role, search } = req.query;

    const filter = {};
    if (role) filter.role = role;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    const skip = (page - 1) * limit;

    const users = await User.find(filter)
      .sort("-createdAt")
      .skip(skip)
      .limit(Number(limit));

    const total = await User.countDocuments(filter);

    res.status(200).json({
      success: true,
      data: {
        users,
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

// @desc    Suspend user
// @route   PUT /api/admin/users/:id/suspend
// @access  Private (Admin)
exports.suspendUser = async (req, res) => {
  try {
    const { suspend } = req.body;
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    user.isSuspended = suspend;
    await user.save();

    res.status(200).json({
      success: true,
      message: `User ${suspend ? "suspended" : "unsuspended"} successfully`,
      data: { user },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get pending verifications
// @route   GET /api/admin/verifications
// @access  Private (Admin)
exports.getPendingVerifications = async (req, res) => {
  try {
    const profiles = await SellerProfile.find({
      verificationStatus: "pending",
    })
      .populate("userId", "name email phone")
      .sort("-createdAt");

    res.status(200).json({
      success: true,
      data: { profiles },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Approve verification
// @route   PUT /api/admin/verifications/:id/approve
// @access  Private (Admin)
exports.approveVerification = async (req, res) => {
  try {
    const profile = await SellerProfile.findById(req.params.id);

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "Seller profile not found",
      });
    }

    profile.verificationStatus = "approved";
    profile.verifiedAt = new Date();
    await profile.save();

    // Update user
    await User.findByIdAndUpdate(profile.userId, { isVerified: true });

    res.status(200).json({
      success: true,
      message: "Seller verification approved",
      data: { profile },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Reject verification
// @route   PUT /api/admin/verifications/:id/reject
// @access  Private (Admin)
exports.rejectVerification = async (req, res) => {
  try {
    const { reason } = req.body;
    const profile = await SellerProfile.findById(req.params.id);

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "Seller profile not found",
      });
    }

    profile.verificationStatus = "rejected";
    profile.rejectionReason = reason;
    await profile.save();

    res.status(200).json({
      success: true,
      message: "Seller verification rejected",
      data: { profile },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get platform analytics
// @route   GET /api/admin/analytics
// @access  Private (Admin)
exports.getAnalytics = async (req, res) => {
  try {
    const [userCount, productCount, orderCount, sellerCount] =
      await Promise.all([
        User.countDocuments(),
        Product.countDocuments(),
        Order.countDocuments(),
        User.countDocuments({ role: "seller", isVerified: true }),
      ]);

    const orders = await Order.find();
    const totalRevenue = orders.reduce((sum, o) => sum + o.totalAmount, 0);

    res.status(200).json({
      success: true,
      data: {
        users: userCount,
        products: productCount,
        orders: orderCount,
        sellers: sellerCount,
        revenue: totalRevenue,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
