import rateLimit from 'express-rate-limit';
import { createChat, chatBody } from '../services/chat.service.js';
import { createChatWriter } from '../services/chatWriter.js';
import { Router } from 'express';
import { authenticateUser, optionalUser } from '../middleware/authUser.js';
import { validate } from '../middleware/validate.js';
import { adminFailureLimiter, orderIpLimiter, orderPhoneLimiter, userLimiter } from '../middleware/rateLimit.js';
import { createMarketplaceController, requireIdempotencyKey } from '../controllers/marketplace.controller.js';
import { createCatalogService } from '../services/catalog.service.js';
import { createOrdersService } from '../services/orders.service.js';
import { createPublicImageUrl } from '../utils/publicUrl.js';
import { BD_DISTRICTS } from '../utils/districts.js';
import {
  addressBody, addressParams, addressPatchBody, listQuery, noQuery, orderBody, orderParams, productParams, productsQuery, profileBody,
} from '../validators/marketplace.validators.js';

/**
 * Storefront routers:
 *   /api/products, /api/categories, /api/potters   public, read-only, allow-listed payloads
 *   /api/customers                                  signed-in customer only (own data)
 *   /api/orders                                     guests and customers; reads need owner / tracking token / admin
 */
export function createMarketplaceRouters({ auth, repos, logger, env, config = {} }) {
  const imageUrl = createPublicImageUrl({ bucket: env.FIREBASE_STORAGE_BUCKET, emulatorHost: env.FIREBASE_STORAGE_EMULATOR_HOST });
  const catalog = createCatalogService({ repos, imageUrl, cacheMs: config.catalogCacheMs });
  const orders = createOrdersService({ repos, imageUrl });
  const c = createMarketplaceController({ catalog, orders, repos });

  const publicRouter = Router();
  const chat = createChat({ catalog, describe: createChatWriter(env, repos.chatQuota) });
  publicRouter.post('/chat', rateLimit({
    windowMs: 60000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Please wait a minute before asking again.' } },
  }), validate({ query: noQuery, body: chatBody }), async (req, res) => {
    res.set('Cache-Control', 'no-store').json(await chat(req.valid.body));
  });
  publicRouter.get('/products', validate({ query: productsQuery }), c.listProducts);
  publicRouter.get('/products/:id', validate({ params: productParams, query: noQuery }), c.getProduct);
  publicRouter.get('/products/:id/photo', validate({ params: productParams, query: noQuery }), async (req, res) => {
    const bytes = await repos.products.publishedPhoto(req.valid.params.id);
    res.set('Cross-Origin-Resource-Policy', 'cross-origin').set('Cache-Control', 'private, no-cache').type('jpeg').send(bytes);
  });
  publicRouter.get('/categories', validate({ query: noQuery }), c.categories);
  publicRouter.get('/potters/featured', validate({ query: noQuery }), c.featuredPotters);
  publicRouter.get('/districts', validate({ query: noQuery }), (_req, res) => res.json({ items: BD_DISTRICTS }));

  const customerRouter = Router();
  customerRouter.use(adminFailureLimiter({ limit: config.failureLimit }));
  customerRouter.use(authenticateUser({ auth, logger }));
  customerRouter.use(userLimiter({ limit: config.perUserLimit }));
  customerRouter.get('/me', validate({ query: noQuery }), c.me);
  customerRouter.patch('/me', validate({ query: noQuery, body: profileBody }), c.saveProfile);
  customerRouter.get('/me/orders', validate({ query: listQuery }), c.myOrders);
  customerRouter.post('/me/addresses', validate({ query: noQuery, body: addressBody }), c.addAddress);
  customerRouter.patch('/me/addresses/:addressId', validate({ params: addressParams, query: noQuery, body: addressPatchBody }), c.updateAddress);
  customerRouter.delete('/me/addresses/:addressId', validate({ params: addressParams, query: noQuery }), c.removeAddress);

  const ordersRouter = Router();
  ordersRouter.post(
    '/',
    orderIpLimiter({ limit: config.orderIpLimit }),
    requireIdempotencyKey,
    optionalUser({ auth, logger }),
    validate({ query: noQuery, body: orderBody }),
    orderPhoneLimiter({ limit: config.orderPhoneLimit }),
    c.createOrder,
  );
  ordersRouter.get('/:id', adminFailureLimiter({ limit: config.failureLimit }), optionalUser({ auth, logger }), validate({ params: orderParams, query: noQuery }), c.getOrder);

  return { publicRouter, customerRouter, ordersRouter };
}
