import { describe, expect, it } from "vitest";
import { limitRequestBody } from "@/worker/request-limits";

const URL_ = "https://app.example.test/api/expenses";

function chunked(chunks: string[]) {
	let sent = 0;
	const body = new ReadableStream<Uint8Array>({
		pull(controller) {
			const chunk = chunks[sent++];
			if (chunk === undefined) controller.close();
			else controller.enqueue(new TextEncoder().encode(chunk));
		},
	});
	const request = new Request(URL_, {
		body,
		duplex: "half",
		headers: { "content-type": "application/json" },
		method: "POST",
	} as RequestInit);
	return { request, sent: () => sent };
}

describe("request body limit", () => {
	it("refuses a declared size over the limit without reading the body", async () => {
		const { request } = chunked(["x".repeat(5)]);
		request.headers.set("content-length", "11");
		const response = await limitRequestBody(request, 10);
		expect(response).toBeInstanceOf(Response);
		expect((response as Response).status).toBe(413);
		expect(request.bodyUsed).toBe(false);
	});

	it("stops reading an undeclared body as soon as it passes the limit", async () => {
		const { request, sent } = chunked(Array.from({ length: 50 }, () => "x".repeat(4)));
		const response = await limitRequestBody(request, 10);
		expect((response as Response).status).toBe(413);
		expect(sent()).toBeLessThan(10);
	});

	it("passes an undeclared body within the limit on unchanged", async () => {
		const { request } = chunked(['{"description":', '"Supermercado"}']);
		const passed = (await limitRequestBody(request, 100)) as Request;
		expect(passed.method).toBe("POST");
		expect(passed.headers.get("content-type")).toBe("application/json");
		expect(await passed.json()).toEqual({ description: "Supermercado" });
	});

	it("leaves requests without a body alone", async () => {
		const request = new Request(URL_);
		expect(await limitRequestBody(request, 0)).toBe(request);
	});
});
