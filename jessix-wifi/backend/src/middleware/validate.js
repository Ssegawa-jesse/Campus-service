const { HttpError } = require('../utils');

/** Validate req.body against a zod schema and replace it with the parsed value. */
function body(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body || {});
    if (!result.success) {
      const issue = result.error.issues[0];
      const field = issue.path.join('.');
      throw new HttpError(400, field ? `${field}: ${issue.message}` : issue.message, result.error.issues);
    }
    req.body = result.data;
    next();
  };
}

module.exports = { body };
