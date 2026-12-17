export interface ApiErrorBody {
  error: { code: string; message: string; details?: Record<string, string[]> };
}

export async function sendJson<T>(url: string, method: string, body: unknown): Promise<
  { ok: true; data: T } | { ok: false; error: ApiErrorBody["error"] }
> {
  try {
    const response = await fetch(url, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await response.json().catch(() => null);
    if (response.ok) return { ok: true, data: json as T };
    return {
      ok: false,
      error: (json as ApiErrorBody | null)?.error ?? {
        code: "INTERNAL_ERROR",
        message: `Request failed (${response.status}).`,
      },
    };
  } catch {
    return { ok: false, error: { code: "NETWORK_ERROR", message: "Network error. Check your connection." } };
  }
}
