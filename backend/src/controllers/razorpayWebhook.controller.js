const crypto = require("crypto");
const service = require("../services/razorpayWebhook.service");

const receive = async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return res.status(503).json({ success: false, message: "Razorpay webhook secret is not configured." });
  if (!Buffer.isBuffer(req.body)) return res.status(415).json({ success: false, message: "Expected a raw JSON webhook body." });
  const signature = req.get("X-Razorpay-Signature") || "";
  if (!/^[a-f0-9]{64}$/i.test(signature)) return res.status(400).json({ success: false, message: "Invalid webhook signature." });
  const expected = crypto.createHmac("sha256", secret).update(req.body).digest();
  const supplied = Buffer.from(signature, "hex");
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) return res.status(400).json({ success: false, message: "Invalid webhook signature." });

  let payload;
  try { payload = JSON.parse(req.body.toString("utf8")); } catch { return res.status(400).json({ success: false, message: "Invalid webhook JSON." }); }
  const eventId = req.get("x-razorpay-event-id");
  if (!eventId || typeof payload.event !== "string") return res.status(400).json({ success: false, message: "Webhook event ID and event name are required." });
  try {
    await service.acceptEvent(eventId, payload);
    return res.status(200).json({ success: true, received: true });
  } catch (error) {
    console.error("Razorpay webhook processing failed:", error.message);
    return res.status(503).json({ success: false, message: "Webhook could not be processed; retry later." });
  }
};

module.exports = { receive };
