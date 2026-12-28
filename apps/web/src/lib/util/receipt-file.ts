import { MAX_RECEIPT_SIZE_BYTES, RECEIPT_CONTENT_TYPES } from "@/lib/const/receipts";

/** Why a chosen file cannot be uploaded, or null. The server checks the contents again. */
export function receiptFileError(file: File): string | null {
	if (!RECEIPT_CONTENT_TYPES.includes(file.type as never))
		return "Usa un archivo JPG, PNG, WebP o PDF.";
	if (file.size > MAX_RECEIPT_SIZE_BYTES) return "La boleta no puede superar 10 MB.";
	if (file.size < 1) return "La boleta está vacía.";
	return null;
}
