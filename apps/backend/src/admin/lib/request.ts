/** Calls our own admin routes with the signed-in user's session. */
export async function request<T>(path: string, body?: unknown, method = body ? "POST" : "GET"): Promise<T> {
  const r = await fetch(path, { credentials: "include", method, headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.message || "Something went wrong. Please try again.")
  return j
}
export const when = (d: string) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
/** Uploads one photo to the store and returns its address. */
export async function uploadPhoto(file: File, types = ["image/jpeg", "image/png", "image/webp"], wrong = "Use a JPG, PNG or WebP photo."): Promise<string> {
  if (!types.includes(file.type)) throw new Error(wrong)
  if (file.size > 5 * 1024 * 1024) throw new Error("This photo is over 5 MB. Use a smaller one.")
  const form = new FormData()
  form.append("files", file)
  const r = await fetch("/admin/uploads", { credentials: "include", method: "POST", body: form }), j = await r.json().catch(() => ({}))
  if (!r.ok || !j.files?.[0]?.url) throw new Error(j.message || "The photo could not be uploaded. Please try again.")
  return j.files[0].url
}
/** A smaller copy of a photo for the AI writer: 1400 pixels is enough to read small print. */
export async function smallPhoto(file: File): Promise<{ type: string; data: string }> {
  const bmp = await createImageBitmap(file), k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas")
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k))
  const x = c.getContext("2d")!
  x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close()
  return { type: "image/jpeg", data: c.toDataURL("image/jpeg", 0.86).split(",")[1] }
}
