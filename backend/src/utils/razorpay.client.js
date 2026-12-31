const basicAuth = (keyId, keySecret) => `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;

const request = async ({ keyId, keySecret, path, method = "GET", body, headers = {} }) => {
  if (!keyId || !keySecret) {
    const error = new Error("Razorpay credentials are not configured on the server.");
    error.statusCode = 503;
    throw error;
  }
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    method,
    headers: { Authorization: basicAuth(keyId, keySecret), ...(body ? { "Content-Type": "application/json" } : {}), ...headers },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15000),
  });
  let payload;
  try { payload = await response.json(); } catch { payload = {}; }
  if (!response.ok) {
    const error = new Error(payload?.error?.description || "Razorpay request failed.");
    error.statusCode = response.status === 401 ? 503 : 502;
    throw error;
  }
  return payload;
};

const paymentRequest = (options) => request({
  ...options,
  keyId: process.env.RAZORPAY_KEY_ID,
  keySecret: process.env.RAZORPAY_KEY_SECRET,
});

const payoutRequest = (options) => request({
  ...options,
  keyId: process.env.RAZORPAYX_KEY_ID,
  keySecret: process.env.RAZORPAYX_KEY_SECRET,
});

module.exports = { paymentRequest, payoutRequest };
