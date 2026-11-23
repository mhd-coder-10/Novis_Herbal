// Standard Security Cookie Configuration
// Ensures JWT auth token is stored in an httpOnly cookie
// Inaccessible to client-side JavaScript, protecting against XSS token theft
export const getAuthCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true, // Crucial: Javascript (DevTools localStorage / scripts) cannot access this cookie
    secure: isProduction, // HTTPS only in production
    sameSite: isProduction ? 'none' : 'lax', // 'lax' for local dev; 'none' for cross-domain HTTPS in prod
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days (matches JWT token expiry)
    path: '/'
  };
};

export default getAuthCookieOptions;
