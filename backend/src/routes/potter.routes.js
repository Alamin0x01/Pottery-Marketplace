import express from 'express';
import jpeg from 'jpeg-js';
import { z } from 'zod';
import { authenticateUser } from '../middleware/authUser.js';
import { validate } from '../middleware/validate.js';
import { adminFailureLimiter, userLimiter } from '../middleware/rateLimit.js';
import { noQuery } from '../validators/marketplace.validators.js';

function validPhoto(value) {
  if (value.length > 409600 || !value.startsWith('/9j/')) return false;
  const bytes = Buffer.from(value, 'base64');
  if (bytes.toString('base64') !== value || bytes.at(-2) !== 255 || bytes.at(-1) !== 217) return false;
  try {
    const { width, height } = jpeg.decode(bytes, {
      maxResolutionInMP: 1.5, maxMemoryUsageInMB: 48, tolerantDecoding: false, useTArray: true,
    });
    return width > 0 && height > 0 && Math.max(width, height) <= 1200;
  } catch {
    return false;
  }
}

export const photoBody = z.object({
  id: z.string().regex(/^[a-f0-9]{32}$/),
  photo: z.string().max(409600).refine(validPhoto, 'Expected JPEG up to 300 KiB'),
}).strict();

export function createPotterRouter({ auth, repos, logger }) {
  const router = express.Router();
  router.use(adminFailureLimiter({}), authenticateUser({ auth, logger }), userLimiter({ limit: 30 }));
  router.get('/photos', validate({ query: noQuery }), async (req, res) => {
    res.set('Cache-Control', 'private, no-store').json(await repos.submissions.recent(req.user.uid));
  });
  router.post('/photos', userLimiter({ limit: 8 }), express.json({ limit: '405kb' }),
    validate({ query: noQuery, body: photoBody }), async (req, res) => {
      res.status(201).json(await repos.submissions.save(req.user.uid, req.valid.body));
    });
  return router;
}
