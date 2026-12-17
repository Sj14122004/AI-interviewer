// On your own computer the backend runs on port 3001. On the live site, calls
// go to the site's own /api address, which the host forwards to the backend.
export const BACKEND_URL = ["localhost", "127.0.0.1"].includes(window.location.hostname)
  ? "http://localhost:3001"
  : "";
