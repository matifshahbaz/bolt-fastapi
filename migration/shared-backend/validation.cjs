'use strict';
const { ApiError } = require('./security.cjs');

function text(value, name, min, max, optional = false) {
  if ((value === null || value === undefined || value === '') && optional) return null;
  if (typeof value !== 'string') throw new ApiError(422, name + ' is invalid');
  const result = value.trim();
  if (result.length < min || result.length > max) throw new ApiError(422, name + ' is invalid');
  return result;
}
function email(value) {
  const result = text(value, 'Email', 3, 255).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) throw new ApiError(422, 'Email is invalid');
  return result;
}
function password(value) {
  if (typeof value !== 'string' || value.length < 8 || value.length > 128) {
    throw new ApiError(422, 'Password is invalid');
  }
  return value;
}
function wholeNumber(value, name, min, max, optional = false) {
  if ((value === null || value === undefined || value === '') && optional) return null;
  if (!Number.isInteger(value) || value < min || value > max) throw new ApiError(422, name + ' is invalid');
  return value;
}
function object(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ApiError(422, 'Request body is invalid');
  }
  return value;
}

module.exports = { text, email, password, wholeNumber, object };
