// Last stop for errors, including ones thrown inside async route handlers
// (see server/async-errors.js). A failed request gets an error status; it
// never stops the server or shows a stack trace. Page requests get the
// plain-paper 404 / error screens; API and asset requests keep the bare
// status they had before.
export function errorPageHandler (err, req, res, _next) {
  const status = Number.isInteger(err?.status ?? err?.statusCode) ? (err.status ?? err.statusCode) : 500;
  if (status >= 500) {
    console.error(`request failed: ${req.method} ${req.path}`, err);
  }
  if (res.headersSent) {
    return res.end();
  }
  const code = status >= 400 && status < 600 ? status : 500;
  const isPage = req.method === 'GET' && !req.path.startsWith('/api/') && !/\.[a-z0-9]+$/i.test(req.path) && req.accepts('html');
  if (isPage && code === 404) {
    return res.status(404).sendFile('404.html', { root: './client' });
  }
  if (isPage && code >= 500) {
    return res.status(code).sendFile('error.html', { root: './client' });
  }
  res.sendStatus(code);
}
