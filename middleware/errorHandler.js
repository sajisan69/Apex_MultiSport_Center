// middleware/errorHandler.js
// Turns errors into clean JSON responses (what you see in Postman)

// No route matched
export const notFound = (req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
};

// A controller called next(err)
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  // Invalid MongoDB id, e.g. /api/courts/123
  if (err.name === 'CastError') {
    return res.status(400).json({ success: false, message: `Invalid id: ${err.value}` });
  }

  // Schema rules failed, e.g. missing name or negative price
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ success: false, message: errors.join(', '), errors });
  }

  // Unique field already used, e.g. two courts with the same name
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    return res.status(409).json({ success: false, message: `A court with this ${field} already exists` });
  }

  // Broken JSON in the request body
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Invalid JSON in request body' });
  }

  console.error(err);
  res.status(500).json({ success: false, message: err.message || 'Server error' });
};
