const base = () => process.env.NEXT_PUBLIC_PYTHON_API_URL ?? ""

export class PythonApiError extends Error {
  status: number
  detail: string
  // Structured body for endpoints that return richer error payloads (e.g.
  // CSV validation returns per-line errors + warnings). Consumers can
  // narrow on this when present; `detail` is always a safe string fallback.
  body: unknown

  constructor(status: number, detail: string, body?: unknown) {
    super(detail)
    this.status = status
    this.detail = detail
    this.body = body ?? null
  }
}

async function parseError(
  res: Response
): Promise<{ message: string; body: unknown }> {
  try {
    const j = (await res.json()) as { detail?: unknown }
    if (typeof j.detail === "string") return { message: j.detail, body: j.detail }
    if (Array.isArray(j.detail))
      return { message: JSON.stringify(j.detail), body: j.detail }
    if (j.detail && typeof j.detail === "object") {
      const withMessage = j.detail as { message?: unknown }
      const msg =
        typeof withMessage.message === "string"
          ? withMessage.message
          : JSON.stringify(j.detail)
      return { message: msg, body: j.detail }
    }
  } catch {
    /* ignore */
  }
  return { message: res.statusText || "Request failed", body: null }
}

export async function pythonFetch<T>(
  path: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const url = `${base()}${path}`
  if (!base()) {
    throw new PythonApiError(0, "NEXT_PUBLIC_PYTHON_API_URL is not set")
  }
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
  })
  if (!res.ok) {
    const { message, body } = await parseError(res)
    throw new PythonApiError(res.status, message, body)
  }
  return res.json() as Promise<T>
}

// Same contract as `pythonFetch` but for multipart uploads — we MUST NOT
// set Content-Type ourselves, otherwise `fetch` will skip the boundary
// generation and FastAPI's parser will 422 on a malformed body.
export async function pythonFetchMultipart<T>(
  path: string,
  accessToken: string,
  formData: FormData
): Promise<T> {
  const url = `${base()}${path}`
  if (!base()) {
    throw new PythonApiError(0, "NEXT_PUBLIC_PYTHON_API_URL is not set")
  }
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: formData,
  })
  if (!res.ok) {
    const { message, body } = await parseError(res)
    throw new PythonApiError(res.status, message, body)
  }
  return res.json() as Promise<T>
}

export type ChatResponse = {
  reply: string
  products: Array<{
    id: string
    title: string
    description: string
    price: number
    stockCount: number
    imageUrl: string
    category: string
    orderCount: number
    isActive: boolean
  }>
  intent: string
  filter_note?: string | null
}

export async function postChat(accessToken: string, message: string) {
  return pythonFetch<ChatResponse>("/v1/chat", accessToken, {
    method: "POST",
    body: JSON.stringify({ message }),
  })
}

export type ZoneDto = {
  id: string
  name: string
  areas: string[]
  baseFee: number
  adjacentFee: number
  crossFee: number
}

export async function getZones(accessToken: string) {
  return pythonFetch<{ zones: ZoneDto[] }>("/v1/catalog/zones", accessToken, {
    method: "GET",
  })
}

export type CheckoutOrdersResponse = {
  paystackReference: string
  amountKobo: number
  orders: Array<{
    id: string
    orderNumber: string
    retailerId: string
    subtotal: number
    deliveryFee: number
    total: number
    status: string
  }>
  metadata: { order_ids: string[] }
}

export async function postCheckoutOrders(
  accessToken: string,
  body: {
    items: Array<{ product_id: string; quantity: number }>
    zone_id: string
    delivery_address: string
    delivery_phone: string
    delivery_name: string
  }
) {
  return pythonFetch<CheckoutOrdersResponse>("/v1/checkout/orders", accessToken, {
    method: "POST",
    body: JSON.stringify(body),
  })
}

export type PaystackInitializeResponse = {
  authorizationUrl: string | null
  accessCode: string | null
  reference: string
  publicKey: string
}

export async function postPaystackInitialize(
  accessToken: string,
  body: {
    reference: string
    amount_kobo: number
    email: string
    metadata?: Record<string, unknown>
  }
) {
  return pythonFetch<PaystackInitializeResponse>("/v1/payments/initialize", accessToken, {
    method: "POST",
    body: JSON.stringify(body),
  })
}

// ---------- Admin ----------

export type AdminRetailer = {
  id: string
  businessName: string
  kycStatus: "pending_review" | "verified" | "rejected" | "suspended"
  contactName: string | null
  phone: string | null
  category: string | null
  cacNumber: string | null
  createdAt: string | null
  applicationStatus: "in_progress" | "submitted" | "approved" | "rejected" | null
  applicationStep: number | null
  rejectionReason: string | null
}

export async function getAdminPendingRetailers(accessToken: string) {
  return pythonFetch<{ retailers: AdminRetailer[] }>(
    "/v1/admin/retailers/pending",
    accessToken,
    { method: "GET", cache: "no-store" }
  )
}

export async function getAdminVerifiedRetailers(accessToken: string) {
  return pythonFetch<{ retailers: AdminRetailer[] }>(
    "/v1/admin/retailers/verified",
    accessToken,
    { method: "GET", cache: "no-store" }
  )
}

export async function verifyAdminRetailer(accessToken: string, retailerId: string) {
  return pythonFetch<{ status: "verified"; retailerId: string }>(
    `/v1/admin/retailers/${retailerId}/verify`,
    accessToken,
    { method: "POST" }
  )
}

export async function rejectAdminRetailer(
  accessToken: string,
  retailerId: string,
  reason: string
) {
  return pythonFetch<{ status: "rejected"; retailerId: string }>(
    `/v1/admin/retailers/${retailerId}/reject`,
    accessToken,
    { method: "POST", body: JSON.stringify({ reason }) }
  )
}

// ---------- Products (admin + retailer read-only) ----------

export type ProductListItem = {
  id: string
  title: string
  description: string
  category: string
  priceKobo: number
  stockCount: number
  lowStockThreshold: number | null
  imageUrl: string | null
  sku: string | null
  isActive: boolean
  source: string | null
  uploadedAt: string | null
  updatedAt: string | null
  createdAt: string | null
}

export type AdminRetailerProductsResponse = {
  retailer: { id: string; businessName: string }
  products: ProductListItem[]
}

export async function getAdminRetailerProducts(
  accessToken: string,
  retailerId: string
) {
  return pythonFetch<AdminRetailerProductsResponse>(
    `/v1/admin/retailers/${retailerId}/products`,
    accessToken,
    { method: "GET", cache: "no-store" }
  )
}

export async function getRetailerOwnProducts(accessToken: string) {
  return pythonFetch<{ products: ProductListItem[] }>(
    "/v1/retailers/me/products",
    accessToken,
    { method: "GET", cache: "no-store" }
  )
}

export type ProductCsvUploadSuccess = {
  retailerId: string
  retailerBusinessName: string
  inserted: number
  updated: number
  embedded: number
  warnings: Array<{ line: number; message: string }>
}

// Backend returns this shape inside `detail` on 422; matches the FastAPI
// contract in `admin.upload_retailer_products`.
export type ProductCsvUploadErrorDetail = {
  message: string
  errors: Array<{ line: number; message: string }>
  warnings: Array<{ line: number; message: string }>
}

export function isProductCsvUploadErrorDetail(
  value: unknown
): value is ProductCsvUploadErrorDetail {
  if (!value || typeof value !== "object") return false
  const v = value as Record<string, unknown>
  return (
    typeof v.message === "string" &&
    Array.isArray(v.errors) &&
    Array.isArray(v.warnings)
  )
}

export async function uploadAdminRetailerProducts(
  accessToken: string,
  retailerId: string,
  file: File
) {
  const fd = new FormData()
  fd.append("file", file, file.name)
  return pythonFetchMultipart<ProductCsvUploadSuccess>(
    `/v1/admin/retailers/${retailerId}/products/upload`,
    accessToken,
    fd
  )
}
