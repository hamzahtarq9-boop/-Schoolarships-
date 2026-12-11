// Shared secret-derived key that lets the PDF renderer see the full ID number of a certificate.
const crypto = require("crypto");
module.exports = (serial) => crypto.createHmac("sha256", (process.env.JWT_SECRET || "dev") + ":volcert-pdf").update(String(serial)).digest("hex").slice(0, 20);
