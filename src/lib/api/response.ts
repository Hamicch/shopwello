export function ok(data: unknown, status = 200): Response {
  return Response.json({ data }, { status })
}

export function err(message: string, status: number): Response {
  return Response.json({ error: message }, { status })
}
