import type { ApiError } from "../contracts";

export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fieldErrors?: Record<string, string>,
  ) {
    super(message);
    this.name = "AppError";
  }
  toJSON(): ApiError {
    return {
      code: this.code,
      message: this.message,
      ...(this.fieldErrors ? { fieldErrors: this.fieldErrors } : {}),
    };
  }
}
export function unavailable(
  message = "This service is not available yet. Please try again after NOOL opens ordering.",
): never {
  throw new AppError(503, "SERVICE_NOT_CONFIGURED", message);
}
