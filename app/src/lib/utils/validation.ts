import { z } from "zod";

/**
 * Nigerian phone number regex
 * Matches: 0801, 0802, 0803, 0805, 0806, 0807, 0808, 0809
 *          0810, 0811, 0812, 0813, 0814, 0815, 0816, 0817, 0818, 0819
 *          0901, 0902, 0903, 0904, 0905, 0906, 0907, 0908, 0909
 *          0701, 0702, 0703, 0704, 0705, 0706, 0707, 0708, 0709
 */
export const NIGERIAN_PHONE_REGEX = /^0[789][01]\d{8}$/;

/**
 * Phone number validation schema
 */
export const phoneSchema = z
  .string()
  .min(11, "Phone number must be 11 digits")
  .max(11, "Phone number must be 11 digits")
  .regex(
    NIGERIAN_PHONE_REGEX,
    "Enter a valid Nigerian phone number (e.g., 08012345678)"
  );

/**
 * Email validation schema
 */
export const emailSchema = z
  .string()
  .min(1, "Email is required")
  .email("Enter a valid email address");

/**
 * Password validation schema
 */
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters");

/**
 * Full name validation schema
 */
export const fullNameSchema = z
  .string()
  .min(2, "Name must be at least 2 characters")
  .max(100, "Name is too long");

/**
 * Buyer signup form schema
 */
export const buyerSignupSchema = z.object({
  fullName: fullNameSchema,
  email: emailSchema,
  password: passwordSchema,
  phone: phoneSchema,
});

export type BuyerSignupInput = z.infer<typeof buyerSignupSchema>;

/**
 * Retailer signup form schema
 */
export const retailerSignupSchema = z.object({
  contactName: fullNameSchema,
  businessName: z.string().min(2, "Business name must be at least 2 characters").max(100, "Business name is too long"),
  email: emailSchema,
  phone: phoneSchema,
  businessCategory: z.string().min(1, "Please select a business category"),
  cacNumber: z.string().optional(),
  password: passwordSchema,
});

export type RetailerSignupInput = z.infer<typeof retailerSignupSchema>;

/**
 * Login form schema
 */
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export type LoginInput = z.infer<typeof loginSchema>;

/**
 * Delivery address schema
 */
export const deliveryAddressSchema = z.object({
  deliveryName: fullNameSchema,
  deliveryPhone: phoneSchema,
  deliveryAddress: z
    .string()
    .min(10, "Please enter a complete delivery address"),
  zoneId: z.string().uuid("Please select a delivery zone"),
});

export type DeliveryAddressInput = z.infer<typeof deliveryAddressSchema>;

/**
 * Validate Nigerian phone number
 */
export function isValidNigerianPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, "");
  return NIGERIAN_PHONE_REGEX.test(digits);
}
