const crypto = require("crypto");
const { TRAFFIC_HASH_SALT, TRAFFIC_BURST_THRESHOLD_PER_MIN } = require("../../../config/env");

function normalizeDate(date = new Date()) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function extractClientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) {
    const first = xff.split(",")[0].trim();
    if (first) return first;
  }
  if (typeof req.ip === "string" && req.ip.trim()) {
    return req.ip.trim();
  }
  return "unknown";
}

function hashValue(value) {
  return crypto.createHash("sha256").update(`${TRAFFIC_HASH_SALT}|${String(value || "")}`).digest("hex");
}

function buildClientIdentity(req, visitorId = "") {
  const ip = extractClientIp(req);
  const userAgent = String(req.headers["user-agent"] || "").trim();
  const acceptLanguage = String(req.headers["accept-language"] || "").trim();
  const secChUa = String(req.headers["sec-ch-ua"] || "").trim();
  const secChPlatform = String(req.headers["sec-ch-ua-platform"] || "").trim();
  const normalizedVisitorId = String(visitorId || "").trim();

  const ipHash = hashValue(ip);
  const visitorHash = normalizedVisitorId ? hashValue(`visitor:${normalizedVisitorId}`) : "";
  const userAgentHash = hashValue(`ua:${userAgent}`);
  const fingerprint = hashValue(
    `fp:${ip}|${userAgent}|${acceptLanguage}|${secChUa}|${secChPlatform}|${normalizedVisitorId}`
  );

  return {
    ipHash,
    visitorHash,
    userAgentHash,
    fingerprint,
    userAgent,
    acceptLanguage
  };
}

function buildSuspicionSignals({ userAgent, acceptLanguage, hitsLastMinute, uniqueRouteCount }) {
  let score = 0;
  const reasons = [];
  const ua = String(userAgent || "").toLowerCase();

  if (!ua) {
    score += 20;
    reasons.push("missing_user_agent");
  }

  if (/(bot|crawler|spider|scrapy|headless|puppeteer|playwright|selenium|httpclient|curl|wget)/i.test(ua)) {
    score += 45;
    reasons.push("automation_user_agent");
  }

  if (!String(acceptLanguage || "").trim()) {
    score += 10;
    reasons.push("missing_accept_language");
  }

  if (hitsLastMinute >= TRAFFIC_BURST_THRESHOLD_PER_MIN) {
    score += 35;
    reasons.push("burst_traffic");
  }

  if (uniqueRouteCount >= 40) {
    score += 20;
    reasons.push("high_route_scan");
  }

  const normalizedScore = Math.min(score, 100);
  let riskLevel = "low";
  if (normalizedScore >= 75) riskLevel = "critical";
  else if (normalizedScore >= 55) riskLevel = "high";
  else if (normalizedScore >= 30) riskLevel = "medium";

  return {
    suspicionScore: normalizedScore,
    riskLevel,
    reasons,
    isLikelyBot: normalizedScore >= 55
  };
}

module.exports = {
  normalizeDate,
  buildClientIdentity,
  buildSuspicionSignals
};
