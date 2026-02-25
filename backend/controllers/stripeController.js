const stripe = require('../utils/stripe'); // Import the centralized instance
const Order = require('../models/Order');
const Cart = require('../models/Cart');

exports.createStripeSession = async (req, res) => {
  console.log('🔵 createStripeSession called');
  console.log('User ID:', req.user?._id);
  
  try {
    // Get user's cart
    const cart = await Cart.findOne({ userId: req.user._id }).populate('items.productId');
    console.log('Cart found:', !!cart);
    console.log('Cart items:', cart?.items?.length);

    if (!cart || cart.items.length === 0) {
      console.log('❌ Cart is empty');
      return res.status(400).json({ success: false, message: 'Cart is empty' });
    }

    // Create line items for Stripe
    const line_items = cart.items.map(item => {
      console.log('Processing item:', item.productId.title, 'Price:', item.productId.price);
      return {
        price_data: {
          currency: 'usd',
          product_data: {
            name: item.productId.title,
            images: item.productId.images ? [item.productId.images[0]] : []
          },
          unit_amount: Math.round(item.productId.price * 100) // Convert to cents
        },
        quantity: item.quantity
      };
    });

    console.log('Creating Stripe session with', line_items.length, 'items');

    // Create Stripe checkout session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items,
      mode: 'payment',
      success_url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/checkout`,
      client_reference_id: req.user._id.toString(), // Link to user
      metadata: {
        userId: req.user._id.toString(),
        cartId: cart._id.toString()
      }
    });

    console.log('✅ Stripe session created:', session.id);
    console.log('Session URL:', session.url);
    
    return res.status(200).json({ success: true, url: session.url });
    
  } catch (err) {
    console.error('❌ Stripe session error:', err.message);
    console.error('Full error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.verifyStripePayment = async (req, res) => {
  console.log('🔵 verifyStripePayment called');
  
  try {
    const { session_id } = req.query;
    console.log('Session ID:', session_id);
    
    if (!session_id) {
      return res.status(400).json({ success: false, message: 'Missing session_id' });
    }

    // Check if order already exists for this session
    const existingOrder = await Order.findOne({ stripeSessionId: session_id });
    if (existingOrder) {
      console.log('✅ Order already exists for this session:', existingOrder._id);
      return res.status(200).json({ success: true, orderId: existingOrder._id });
    }

    // Retrieve the session from Stripe
    const session = await stripe.checkout.sessions.retrieve(session_id);
    console.log('Payment status:', session.payment_status);

    if (session.payment_status === 'paid') {
      // Get user's cart
      const cart = await Cart.findOne({ userId: req.user._id }).populate('items.productId');
      
      if (!cart || cart.items.length === 0) {
        console.log('❌ Cart not found or empty - checking if order was already created');
        // Payment was successful but cart is empty - order might have been created already
        // Check again for existing order (race condition)
        const orderCheck = await Order.findOne({ 
          buyerId: req.user._id,
          stripeSessionId: session_id 
        });
        
        if (orderCheck) {
          console.log('✅ Found existing order:', orderCheck._id);
          return res.status(200).json({ success: true, orderId: orderCheck._id });
        }
        
        return res.status(400).json({ 
          success: false, 
          message: 'Cart not found - order may have been processed already' 
        });
      }

      // Prepare order items
      const orderItems = cart.items.map(item => ({
        productId: item.productId._id,
        quantity: item.quantity,
        variantSku: item.variantSku,
        price: item.productId.price,
        title: item.productId.title,
        image: item.productId.images[0],
        sellerId: item.productId.sellerId
      }));

      // Calculate totals
      const subtotal = orderItems.reduce((acc, i) => acc + i.price * i.quantity, 0);
      const shippingCost = 200;
      const tax = subtotal * 0.17;
      const totalAmount = subtotal + shippingCost + tax;

      // Create order in database
      const order = await Order.create({
        buyerId: req.user._id,
        items: orderItems,
        shippingAddress: req.user.shippingAddress || {},
        subtotal,
        shippingCost,
        tax,
        totalAmount,
        paymentMethod: 'card',
        paymentStatus: 'completed',
        orderStatus: 'pending',
        stripeSessionId: session_id,
        stripePaymentIntentId: session.payment_intent,
        statusHistory: [{ status: 'pending', timestamp: new Date() }],
        estimatedDelivery: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
      });

      // Clear cart
      cart.items = [];
      await cart.save();

      console.log('✅ Order created:', order._id);
      return res.status(200).json({ success: true, orderId: order._id });
    }

    res.status(400).json({ success: false, message: 'Payment not completed' });
    
  } catch (err) {
    console.error('❌ Payment verification error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};
