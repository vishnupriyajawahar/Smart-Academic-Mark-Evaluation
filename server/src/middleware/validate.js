import { AppError } from '../utils/errors.js';

export function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const fieldErrors = {};
      for (const issue of result.error.issues) {
        const path = issue.path.join('.') || 'body';
        if (!fieldErrors[path]) {
          fieldErrors[path] = issue.message;
        }
      }
      return next(
        new AppError(
          result.error.issues[0]?.message || 'Validation failed',
          400,
          fieldErrors
        )
      );
    }
    req.body = result.data;
    return next();
  };
}

