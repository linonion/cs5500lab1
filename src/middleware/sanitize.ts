import type { RequestHandler } from "express";

import { HttpError } from "./errorHandler";

const MAX_DEPTH = 10;
const MAX_VALUES = 1_000;
const PROHIBITED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function containsUnsafeInput(value: unknown): boolean {
  const pending: Array<{ depth: number; value: unknown }> = [
    { depth: 0, value },
  ];
  let visited = 0;

  while (pending.length > 0) {
    const current = pending.pop();
    if (!current) {
      break;
    }
    visited += 1;
    if (visited > MAX_VALUES || current.depth > MAX_DEPTH) {
      return true;
    }

    if (Array.isArray(current.value)) {
      for (const item of current.value) {
        pending.push({ depth: current.depth + 1, value: item });
      }
      continue;
    }
    if (typeof current.value !== "object" || current.value === null) {
      continue;
    }

    for (const [key, child] of Object.entries(current.value)) {
      if (
        key.startsWith("$") ||
        key.includes(".") ||
        PROHIBITED_KEYS.has(key)
      ) {
        return true;
      }
      pending.push({ depth: current.depth + 1, value: child });
    }
  }

  return false;
}

export const sanitizeRequest: RequestHandler = (
  request,
  _response,
  next,
): void => {
  if (containsUnsafeInput(request.body) || containsUnsafeInput(request.query)) {
    throw new HttpError(
      400,
      "UNSAFE_INPUT",
      "Request contains prohibited input keys or excessive nesting.",
    );
  }
  next();
};
