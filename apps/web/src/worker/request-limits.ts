/**
 * The largest request the app needs is a 10 MB file sent as base64 inside a JSON message, plus the
 * message around it.
 */
export const MAX_REQUEST_BYTES = 16 * 1024 * 1024;

function tooLarge(): Response {
	return Response.json(
		{ code: "REQUEST_TOO_LARGE", message: "La solicitud es demasiado grande." },
		{ headers: { "Cache-Control": "no-store" }, status: 413 },
	);
}

async function readUpTo(
	body: ReadableStream<Uint8Array>,
	limit: number,
): Promise<Uint8Array<ArrayBuffer> | null> {
	const reader = body.getReader();
	const chunks: Uint8Array[] = [];
	let size = 0;
	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		size += value.byteLength;
		if (size > limit) {
			await reader.cancel().catch(() => undefined);
			return null;
		}
		chunks.push(value);
	}
	const bytes = new Uint8Array(size);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return bytes;
}

/**
 * Returns the request to handle, or the refusal. OpenNext reads the whole body into memory before
 * any route runs, so a route cannot refuse a large one in time.
 */
export async function limitRequestBody(
	request: Request,
	limit: number = MAX_REQUEST_BYTES,
): Promise<Request | Response> {
	if (!request.body) return request;
	const declared = request.headers.get("content-length");
	if (declared !== null) return Number(declared) <= limit ? request : tooLarge();
	const bytes = await readUpTo(request.body, limit);
	return bytes ? new Request(request, { body: bytes }) : tooLarge();
}
