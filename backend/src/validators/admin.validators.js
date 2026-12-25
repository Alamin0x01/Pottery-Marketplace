import { z } from 'zod';
import { ORDER_STATUS, PRODUCT_STATUS, POTTER_STATUS } from '../db/enums.js';
import { orderId, money, text, potterId, deviceId, district as districtSchema } from '../db/schemas/common.js';
import { potterAdminCreateSchema, potterAdminUpdateSchema, potterStatusSchema } from '../db/schemas/potters.js';
import { deviceRegisterSchema, deviceStatusSchema, statusReasonSchema } from '../db/schemas/devices.js';

// All admin query schemas are strict: unknown parameters are a 400, never silently ignored.
const limit = (max, fallback) => z.coerce.number().int().min(1).max(max).default(fallback);
const cursor = z.string().min(1).max(300);

export const listQuery = z.strictObject({ limit: limit(100, 20), cursor: cursor.optional() });

export const adminOrderParams = z.strictObject({ id: orderId });
const expectedStatus = z.enum(ORDER_STATUS);
export const orderStatusBody = z.discriminatedUnion('status', [
  z.strictObject({ expectedStatus, status: z.enum(['contacted', 'price_negotiation', 'processing', 'delivered']) }),
  z.strictObject({ expectedStatus, status: z.literal('confirmed'), negotiatedPrice: money }),
  z.strictObject({ expectedStatus, status: z.literal('shipped'), courierName: text(2, 80), trackingNumber: text(2, 100) }),
  z.strictObject({ expectedStatus, status: z.literal('cancelled'), note: text(3, 200) }),
]);

export const ordersQuery = listQuery.extend({
  status: z.enum(ORDER_STATUS).optional(),
  potterId: potterId.optional(),
  needsAttention: z.enum(['true', 'false']).optional(),
});

export const productsQuery = listQuery.extend({
  status: z.enum(PRODUCT_STATUS).optional(),
  potterId: potterId.optional(),
});

export const activityQuery = z.strictObject({ limit: limit(50, 10) });

export const searchQuery = z.strictObject({ q: z.string().trim().min(1).max(40) });

export const noQuery = z.strictObject({});

// ---- Phase 4: potters and devices ---------------------------------------------------------------
export const DEVICE_FILTER_STATUS = ['unassigned', 'active', 'offline', 'disabled', 'lost'];

export const pottersQuery = listQuery.extend({
  q: z.string().trim().min(1).max(60).optional(),
  status: z.enum(POTTER_STATUS).optional(),
  district: districtSchema.optional(),
});

const photoId = z.string().regex(/^[a-f0-9]{32}$/);
export const photoListQuery = z.strictObject({ cursor: photoId.optional() });
export const photoParams = z.strictObject({ id: potterId, photoId });
export const photoReviewBody = z.strictObject({ status: z.enum(['approved', 'rejected']) });

export const potterParams = z.strictObject({ id: potterId });
export const potterBody = potterAdminCreateSchema;
export const potterPatchBody = potterAdminUpdateSchema;
export const potterStatusBody = z.strictObject({ status: potterStatusSchema });

export const devicesQuery = listQuery.extend({
  q: z.string().trim().min(1).max(20).optional(),
  status: z.enum(DEVICE_FILTER_STATUS).optional(),
});

export const deviceParams = z.strictObject({ id: deviceId });
export const deviceRegisterBody = z.strictObject({
  model: deviceRegisterSchema.shape.model.optional(),
  pollIntervalSec: deviceRegisterSchema.shape.pollIntervalSec.optional(),
});
export const deviceAssignBody = z.strictObject({ deviceId, potterId });
export const deviceStatusBody = z.strictObject({ status: deviceStatusSchema, reason: statusReasonSchema.optional() });
export const deviceRevokeBody = z.strictObject({ reason: statusReasonSchema.optional() });
export const emptyBody = z.strictObject({});
