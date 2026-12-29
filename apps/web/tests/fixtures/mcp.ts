import type { JsonSchemaType, JsonSchemaValidator } from "@modelcontextprotocol/sdk/validation";
import { AjvJsonSchemaValidator } from "@modelcontextprotocol/sdk/validation/ajv";

// Each client still discovers its own tools and validates every output. Within a test
// file, compile identical JSON schemas only once, even across separate connections.
const compiled = new Map<string, JsonSchemaValidator<unknown>>();

export const outputSchemas = {
	getValidator<T>(schema: JsonSchemaType): JsonSchemaValidator<T> {
		const key = JSON.stringify(schema);
		let validate = compiled.get(key);
		if (!validate) {
			validate = new AjvJsonSchemaValidator().getValidator(schema);
			compiled.set(key, validate);
		}
		return validate as JsonSchemaValidator<T>;
	},
};
