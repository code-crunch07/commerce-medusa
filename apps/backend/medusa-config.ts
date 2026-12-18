import { ContainerRegistrationKeys, Modules, loadEnv, defineConfig } from '@medusajs/framework/utils'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

// Keys for these services are entered in the admin under Integrations, so every provider is always loaded and checks for itself whether it is on.
const payment = { resolve: '@medusajs/medusa/payment', options: { providers: [{ resolve: './src/modules/razorpay', id: 'razorpay' }] } }
const notification = {
  resolve: '@medusajs/medusa/notification',
  options: {
    providers: [
      // Medusa's own messages inside the admin.
      { resolve: '@medusajs/medusa/notification-local', id: 'local', options: { name: 'Local Notification Provider', channels: ['feed'] } },
      { resolve: './src/modules/brevo', id: 'brevo', options: { channels: ['email'] } },
    ],
  },
}
const auth = {
  resolve: '@medusajs/medusa/auth',
  dependencies: [Modules.CACHING, ContainerRegistrationKeys.LOGGER],
  options: { providers: [{ resolve: '@medusajs/medusa/auth-emailpass', id: 'emailpass' }, { resolve: './src/modules/google-login', id: 'google' }, { resolve: './src/modules/otp-login', id: 'otp' }] },
}

// Uploaded photos are kept on the server. Online, their links must use the shop's public address.
const file = { resolve: '@medusajs/medusa/file', options: { providers: [{ resolve: '@medusajs/medusa/file-local', id: 'local', options: { backend_url: `${(process.env.BACKEND_URL || 'http://localhost:9000').replace(/\/+$/, '')}/static` } }] } }

module.exports = defineConfig({
  modules: [file, { resolve: './src/modules/quote' }, { resolve: './src/modules/contact' }, { resolve: './src/modules/slides' }, { resolve: './src/modules/homepage' }, { resolve: './src/modules/menus' }, { resolve: './src/modules/integrations' }, { resolve: './src/modules/extras' }, payment, notification, auth],
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
      // Google and mobile codes are for customers only, never for this admin.
      authMethodsPerActor: { user: ['emailpass'], customer: ['emailpass', 'google', 'otp'] },
    }
  }
})
