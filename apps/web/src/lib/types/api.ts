export interface ApiError {
	message: string;
	httpStatus?: number;
	code?: string;
	errors?: Record<string, string[] | undefined>;
}
