const API_BASE = "/api/v1"

async function apiFetch<T>(
  path: string,
  options: RequestInit
): Promise<{ data: T } | { error: string }> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  })

  const text = await res.text()
  const json = text ? JSON.parse(text) : {}

  if (!res.ok) return { error: json.error ?? "Something went wrong" }
  return { data: json.data as T }
}

export const api = {
  auth: {
    signup: (body: {
      fullName: string
      email: string
      password: string
      phone: string
    }) =>
      apiFetch<{ message: string }>("/auth/signup", {
        method: "POST",
        body: JSON.stringify(body),
      }),

    retailerSignup: (body: {
      contactName: string
      businessName: string
      email: string
      password: string
      phone: string
      businessCategory: string
      cacNumber?: string
    }) =>
      apiFetch<{ message: string }>("/auth/retailer-signup", {
        method: "POST",
        body: JSON.stringify(body),
      }),

    login: (body: { email: string; password: string }) =>
      apiFetch<{ user: { id: string; email: string; role: string } }>(
        "/auth/login",
        { method: "POST", body: JSON.stringify(body) }
      ),

    logout: () =>
      apiFetch<{ success: boolean }>("/auth/logout", { method: "POST" }),
  },
}
