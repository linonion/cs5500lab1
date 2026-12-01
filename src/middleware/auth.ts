import { createHmac, timingSafeEqual } from "node:crypto";

import type { RequestHandler } from "express";

import { appConfig } from "../config/app.config";
import { HttpError } from "./errorHandler";
import { isNonEmptyString, isRecord } from "../utils/validation";

interface JwtHeader {
  alg: "HS256";
}

interface JwtPayload {
  sub: string;
  exp: number;
  nbf?: number;
}

declare global {
  namespace Express {
    interface Request {
      authenticatedUserId?: string;
    }
  }
}

function decodeJsonSegment(segment: string): unknown {
  try {
    return JSON.parse(Buffer.from(segment, "base64url").toString("utf8"));
  } catch {
    throw new HttpError(401, "INVALID_TOKEN", "Bearer token is invalid.");
  }
}

function parseHeader(value: unknown): JwtHeader {
  if (!isRecord(value) || value.alg !== "HS256") {
    throw new HttpError(401, "INVALID_TOKEN", "Bearer token is invalid.");
  }
  return { alg: value.alg };
}

function parsePayload(value: unknown): JwtPayload {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.sub) ||
    typeof value.exp !== "number" ||
    !Number.isInteger(value.exp) ||
    (value.nbf !== undefined &&
      (typeof value.nbf !== "number" || !Number.isInteger(value.nbf)))
  ) {
    throw new HttpError(401, "INVALID_TOKEN", "Bearer token is invalid.");
  }

  return { sub: value.sub, exp: value.exp, nbf: value.nbf };
}

function verifyJwt(token: string, secret: string): JwtPayload {
  const segments = token.split(".");
  if (
    segments.length !== 3 ||
    segments.some((segment) => segment.length === 0)
  ) {
    throw new HttpError(401, "INVALID_TOKEN", "Bearer token is invalid.");
  }

  const [encodedHeader, encodedPayload, encodedSignature] = segments;
  parseHeader(decodeJsonSegment(encodedHeader));

  const expectedSignature = createHmac("sha256", secret)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest();
  let suppliedSignature: Buffer;
  try {
    suppliedSignature = Buffer.from(encodedSignature, "base64url");
  } catch {
    throw new HttpError(401, "INVALID_TOKEN", "Bearer token is invalid.");
  }

  if (
    suppliedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(suppliedSignature, expectedSignature)
  ) {
    throw new HttpError(401, "INVALID_TOKEN", "Bearer token is invalid.");
  }

  const payload = parsePayload(decodeJsonSegment(encodedPayload));
  const currentTime = Math.floor(Date.now() / 1000);
  if (
    payload.exp <= currentTime ||
    (payload.nbf !== undefined && payload.nbf > currentTime)
  ) {
    throw new HttpError(401, "INVALID_TOKEN", "Bearer token is invalid.");
  }

  return payload;
}

export const authenticate: RequestHandler = (
  request,
  _response,
  next,
): void => {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) {
    throw new HttpError(
      401,
      "AUTHENTICATION_REQUIRED",
      "A Bearer token is required.",
    );
  }

  const token = authorization.slice("Bearer ".length);
  request.authenticatedUserId = verifyJwt(token, appConfig.authTokenSecret).sub;
  next();
};

export const authorizePathUser: RequestHandler = (
  request,
  _response,
  next,
): void => {
  if (request.authenticatedUserId !== request.params.userId) {
    throw new HttpError(
      403,
      "FORBIDDEN",
      "You may only access your own reservations.",
    );
  }
  next();
};
