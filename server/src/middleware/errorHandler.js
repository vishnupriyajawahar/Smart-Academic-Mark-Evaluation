import { env } from '../config/env.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'An unexpected server error occurred.';
  let details = err.details || null;

  // Mongoose duplicate key error
  if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyPattern || {});
    if (fields.includes('registerNumber')) {
      message = 'A student with this register number already exists in the selected academic year and semester.';
    } else if (fields.includes('email')) {
      message = 'An account with this email address already exists.';
    } else if (fields.includes('employeeId')) {
      message = 'An account with this employee ID already exists.';
    } else if (fields.includes('code')) {
      message = 'A subject with this code already exists for the selected class, academic year, and semester.';
    } else {
      message = `Duplicate record for ${fields.join(', ') || 'unique field'}.`;
    }
  }

  // Mongoose CastError (invalid ObjectId)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path || 'identifier'}: ${err.value}`;
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    details = {};
    for (const [k, v] of Object.entries(err.errors || {})) {
      details[k] = v.message;
    }
    message = Object.values(details)[0] || 'Database validation failed.';
  }

  if (statusCode >= 500 && env.isProd) {
    message = 'Internal server error. Please try again later.';
    details = null;
  }

  if (statusCode >= 500) {
    console.error('[Server Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(details ? { details } : {}),
  });
}

