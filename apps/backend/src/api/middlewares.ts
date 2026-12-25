import { authenticate, configureStoreSearch, defineMiddlewares } from '@medusajs/framework/http'
import { limitFailures, visitor } from '../lib/limit-failures'

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
    { method: ['POST'], matcher: '/store/track', middlewares: [limitFailures('tracking', (b) => b.number)] },
    { method: ['POST'], matcher: '/auth/customer/emailpass', middlewares: [limitFailures('sign-in', (b) => b.email)] },
    { method: ['POST'], matcher: '/auth/customer/emailpass/reset-password', middlewares: [limitFailures('password reset', (b) => b.identifier, { max: 3, every: true })] },
    { method: ['POST'], matcher: '/store/quotes', middlewares: [limitFailures('quote', (b) => b.email, { max: 5, every: true })] },
    { method: ['POST'], matcher: '/store/contact', middlewares: [limitFailures('message', (b) => b.email, { max: 5, every: true })] },
    { method: ['POST'], matcher: '/store/visits', middlewares: [limitFailures('booking', (b) => b.phone, { max: 6, every: true }), limitFailures('booking', () => 'all', { max: 100, every: true })] },
    // Every answer costs money. The monthly and daily limits are in lib/assistant.
    { method: ['POST'], matcher: '/store/assistant', middlewares: [limitFailures('chat', (_, req) => visitor(req), { max: 60, every: true }), limitFailures('chat', () => 'all', { max: 600, every: true })] },
    // The signature of a WhatsApp message is worked out from the exact text that was sent.
    { method: ['POST'], matcher: '/whatsapp', bodyParser: { sizeLimit: '3mb', preserveRawBody: true } },
    // Nobody can try out gift card codes.
    { method: ['POST'], matcher: '/store/gift-card', middlewares: [limitFailures('gift card', (b) => b.cart_id)] },
    { method: ['POST'], matcher: '/store/gift-card/check', middlewares: [limitFailures('gift card', () => 'all', { max: 100 })] },
    // A code costs money to send, so there is a limit per number and one for the whole shop.
    { method: ['POST'], matcher: '/auth/customer/otp', middlewares: [limitFailures('mobile code', (b) => (b.code ? `try-${b.phone}` : `send-${b.phone}`), { max: 5, every: true }), limitFailures('mobile code', (b) => (b.code ? `try-${b.phone}` : 'all'), { max: 200, every: true })] },
    { method: ['POST'], matcher: '/store/stock-alerts', middlewares: [limitFailures('stock alert', (b) => b.email, { max: 10, every: true })] },
    { method: ['POST'], matcher: '/store/newsletter', middlewares: [limitFailures('sign-up', (b) => b.email, { max: 3, every: true })] },
    { method: ['POST'], matcher: '/store/reviews', bodyParser: { sizeLimit: '6mb' }, middlewares: [authenticate('customer', ['bearer', 'session'])] },
    // The link in a review request email, for customers without an account.
    { method: ['POST'], matcher: '/store/order-reviews', bodyParser: { sizeLimit: '6mb' }, middlewares: [limitFailures('review', (b) => b.order)] },
    { method: ['POST'], matcher: '/store/my-order', middlewares: [authenticate('customer', ['bearer', 'session'])] },
    { method: ['GET', 'POST'], matcher: '/store/points', middlewares: [authenticate('customer', ['bearer', 'session'])] },
    // Photos for the AI writer travel inside the request.
    { method: ['POST'], matcher: '/admin/write-product', bodyParser: { sizeLimit: '16mb' } },
    { method: ['POST'], matcher: '/admin/bulk-products', bodyParser: { sizeLimit: '2mb' } },
    { method: ['GET'], matcher: '/store/reviews/mine', middlewares: [authenticate('customer', ['bearer', 'session'])] },
    { method: ['GET', 'POST'], matcher: '/store/return-requests', middlewares: [authenticate('customer', ['bearer', 'session'])] },
    {
      method: ['POST'],
      matcher: '/store/search',
      middlewares: [
        configureStoreSearch({
          allowed_indexes: {
            product: true,
          },
        }),
      ],
    },
  ],
})
