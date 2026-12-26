import { BRAND } from "@/lib/const/brand";
import { escapeHtml } from "@/lib/util/escape-html";

export function emailLayout(body: string) {
	return `<div style="font-family:Arial,sans-serif;font-size:16px;color:#511431;background:#fff9f7;line-height:1.5;max-width:560px;margin:auto;border-radius:20px">
		<div style="padding:16px 24px;background:#f9dce5;border-radius:20px 20px 0 0;font:bold 28px Georgia,serif;letter-spacing:-1px">${BRAND.name}</div>
		<div style="padding:8px 24px 20px">${body}</div>
	</div>`;
}

export function emailAction(url: string, label: string) {
	return `<p style="margin:24px 0"><a href="${escapeHtml(url)}" style="background:#511431;color:#fff;text-decoration:none;border-radius:999px;padding:14px 24px;font-weight:bold;display:inline-block">${escapeHtml(label)}</a></p>`;
}
