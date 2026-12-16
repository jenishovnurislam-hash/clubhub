export function reply(data: unknown, status = 200, cookie?: string) {
  const headers = new Headers({"Cache-Control": "private, no-store", "Vary": "Cookie, x-clubhub-code"});
  if (cookie) headers.set("Set-Cookie", cookie);
  return Response.json(data, {status, headers});
}

export const fail = (error: string, status = 400) => reply({error}, status);

export function validatePost(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return fail("origin", 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail("invalid", 415);
  return null;
}
