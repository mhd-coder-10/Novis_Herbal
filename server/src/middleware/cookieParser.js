// Zero-dependency Cookie Parser Middleware for Express
export const cookieParserMiddleware = (req, res, next) => {
  req.cookies = {};
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const items = cookieHeader.split(';');
    for (const item of items) {
      const parts = item.split('=');
      const name = parts[0]?.trim();
      const value = parts.slice(1).join('=').trim();
      if (name) {
        try {
          req.cookies[name] = decodeURIComponent(value);
        } catch {
          req.cookies[name] = value;
        }
      }
    }
  }
  next();
};

export default cookieParserMiddleware;
