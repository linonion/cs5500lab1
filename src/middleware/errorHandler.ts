import type { ErrorRequestHandler } from "express";

import type { ErrorResponse } from "../types/reservation";
import { isRecord } from "../utils/validation";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _request,
  response,
  _next,
): void => {
  const isHttpError = error instanceof HttpError;
  const isInvalidJson =
    isRecord(error) &&
    error.type === "entity.parse.failed" &&
    error.status === 400;
  const isPayloadTooLarge =
    isRecord(error) &&
    error.type === "entity.too.large" &&
    error.status === 413;
  const status = isHttpError
    ? error.status
    : isInvalidJson
      ? 400
      : isPayloadTooLarge
        ? 413
        : 500;
  const body: ErrorResponse = isHttpError
    ? { code: error.code, message: error.message }
    : isInvalidJson
      ? { code: "INVALID_JSON", message: "Request body must be valid JSON." }
      : isPayloadTooLarge
        ? {
            code: "PAYLOAD_TOO_LARGE",
            message: "Request body exceeds the 100 KB limit.",
          }
        : {
            code: "INTERNAL_SERVER_ERROR",
            message: "An unexpected server error occurred.",
          };

  if (!isHttpError && !isInvalidJson && !isPayloadTooLarge) {
    console.error("Unhandled request error", error);
  }

  response.status(status).json(body);
};
