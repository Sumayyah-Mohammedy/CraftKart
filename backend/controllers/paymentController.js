const Stripe = require('stripe')
const Order = require('../models/Order')
const Cart = require('../models/Cart')
const Product = require('../models/Product')

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)

exports.createStripeSession = async (req, res) => {
  try {
    const userId = req.user._id
    const cart = await Cart.findOne({ userId }).populate('items.productId')

    if (!cart || cart.items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Your cart is empty'
      })
    }

    const lineItems = cart.items.map(item => ({
      price_data: {
        currency: 'usd',
        product_data: {
          name: item.productId.title
        },
        unit_amount: item.productId.price * 100
      },
      quantity: item.quantity
    }))

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'payment',
      line_items: lineItems,
      success_url: `${process.env.FRONTEND_URL}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.FRONTEND_URL}/payment-failed`,
      metadata: {
        userId: String(userId)
      }
    })

    res.status(200).json({
      success: true,
      url: session.url
    })

  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message
    })
  }
}

exports.verifyStripePayment = async (req, res) => {
  try {
    const { session_id } = req.query
    const session = await stripe.checkout.sessions.retrieve(session_id)

    if (!session || session.payment_status !== 'paid') {
      return res.status(400).json({
        success: false,
        message: 'Payment not completed'
      })
    }

    const userId = session.metadata.userId
    const cart = await Cart.findOne({ userId }).populate('items.productId')

    if (!cart) {
      return res.status(400).json({
        success: false,
        message: 'Cart not found'
      })
    }

    let subtotal = 0
    const orderItems = []

    for (const item of cart.items) {
      if (!item.productId || item.productId.status !== 'active') continue

      const total = item.productId.price * item.quantity
      subtotal += total

      orderItems.push({
        productId: item.productId._id,
        sellerId: item.productId.sellerId,
        title: item.productId.title,
        image: item.productId.images[0],
        variantSku: item.variantSku,
        quantity: item.quantity,
        price: item.productId.price
      })

      item.productId.stock -= item.quantity
      item.productId.soldCount += item.quantity
      await item.productId.save()
    }

    const shippingCost = 200
    const tax = subtotal * 0.17
    const totalAmount = subtotal + shippingCost + tax

    const order = await Order.create({
      buyerId: userId,
      items: orderItems,
      shippingAddress: session.customer_details.address,
      subtotal,
      shippingCost,
      tax,
      totalAmount,
      paymentMethod: 'card',
      paymentStatus: 'completed',
      orderStatus: 'pending',
      statusHistory: [{ status: 'pending', timestamp: new Date() }],
      estimatedDelivery: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
    })

    await Cart.findOneAndUpdate(
      { userId },
      { $set: { items: [] } }
    )

    res.status(200).json({
      success: true,
      message: 'Payment verified & order created',
      orderId: order._id
    })

  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message
    })
  }
}
