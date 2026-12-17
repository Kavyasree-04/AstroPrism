import type { RequestHandler } from "express";
import type { ZodType } from "zod";

/** Validates and replaces req.body with the parsed value for future routes. */
export function validateBody<TSchema extends ZodType>(schema: TSchema): RequestHandler {
  return (request, _response, next) => {
    const result = schema.safeParse(request.body);
    if (!result.success) {
      next(result.error);
      return;
    }

    request.body = result.data;
    next();
  };
}
