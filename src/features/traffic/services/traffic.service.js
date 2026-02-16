const Traffic = require("../models/traffic.model");
const TrafficActor = require("../models/traffic-actor.model");
const { normalizeDate, buildClientIdentity, buildSuspicionSignals } = require("../utils/client-identity");

async function registerTrafficHit(req, payload = {}) {
  const now = new Date();
  const date = normalizeDate();
  const route = payload.route || req.path || "/unknown";
  const method = (payload.method || req.method || "GET").toUpperCase();
  const identity = buildClientIdentity(req, payload.visitorId);
  const key = `${date}:${method}:${route}`;

  const trafficDoc = await Traffic.findOneAndUpdate(
    { key },
    [
      {
        $set: {
          key,
          date,
          route,
          method,
          lastHitAt: new Date(),
          totalHits: { $add: [{ $ifNull: ["$totalHits", 0] }, 1] },
          recentFingerprints: {
            $let: {
              vars: {
                existing: { $ifNull: ["$recentFingerprints", []] }
              },
              in: {
                $cond: [
                  { $in: [identity.fingerprint, "$$existing"] },
                  "$$existing",
                  { $slice: [{ $concatArrays: ["$$existing", [identity.fingerprint]] }, -4096] }
                ]
              }
            }
          }
        }
      },
      {
        $set: {
          uniqueUsers: { $size: "$recentFingerprints" }
        }
      }
    ],
    {
      upsert: true,
      new: true,
      projection: { recentFingerprints: 0 }
    }
  ).lean();

  const actor = await TrafficActor.findOne({
    date,
    fingerprint: identity.fingerprint
  }).select("+recentHitTimes");

  let actorDoc = actor;
  if (!actorDoc) {
    actorDoc = new TrafficActor({
      date,
      fingerprint: identity.fingerprint,
      ipHash: identity.ipHash,
      visitorHash: identity.visitorHash,
      userAgentHash: identity.userAgentHash,
      userAgent: identity.userAgent,
      totalHits: 0,
      uniqueRoutes: [],
      recentHitTimes: [],
      hitsLastMinute: 0,
      suspicionScore: 0,
      riskLevel: "low",
      reasons: [],
      isLikelyBot: false,
      isBlocked: false,
      blockedAt: null,
      blockedReason: "",
      lastHitAt: now
    });
  }

  actorDoc.totalHits += 1;
  actorDoc.ipHash = identity.ipHash;
  actorDoc.visitorHash = identity.visitorHash || actorDoc.visitorHash;
  actorDoc.userAgentHash = identity.userAgentHash;
  actorDoc.userAgent = identity.userAgent;
  actorDoc.lastHitAt = now;
  if (!actorDoc.uniqueRoutes.includes(route)) {
    actorDoc.uniqueRoutes.push(route);
    if (actorDoc.uniqueRoutes.length > 200) {
      actorDoc.uniqueRoutes = actorDoc.uniqueRoutes.slice(-200);
    }
  }

  actorDoc.recentHitTimes.push(now);
  if (actorDoc.recentHitTimes.length > 240) {
    actorDoc.recentHitTimes = actorDoc.recentHitTimes.slice(-240);
  }
  const oneMinuteAgoMs = now.getTime() - 60 * 1000;
  actorDoc.recentHitTimes = actorDoc.recentHitTimes.filter((time) => new Date(time).getTime() >= oneMinuteAgoMs);
  actorDoc.hitsLastMinute = actorDoc.recentHitTimes.length;

  const detection = buildSuspicionSignals({
    userAgent: identity.userAgent,
    acceptLanguage: identity.acceptLanguage,
    hitsLastMinute: actorDoc.hitsLastMinute,
    uniqueRouteCount: actorDoc.uniqueRoutes.length
  });
  actorDoc.suspicionScore = detection.suspicionScore;
  actorDoc.riskLevel = detection.riskLevel;
  actorDoc.reasons = detection.reasons;
  actorDoc.isLikelyBot = detection.isLikelyBot;

  await actorDoc.save();

  return {
    traffic: trafficDoc,
    actor: {
      id: actorDoc.id,
      date: actorDoc.date,
      totalHits: actorDoc.totalHits,
      hitsLastMinute: actorDoc.hitsLastMinute,
      riskLevel: actorDoc.riskLevel,
      suspicionScore: actorDoc.suspicionScore,
      isLikelyBot: actorDoc.isLikelyBot,
      isBlocked: actorDoc.isBlocked,
      reasons: actorDoc.reasons,
      lastHitAt: actorDoc.lastHitAt
    }
  };
}

module.exports = {
  registerTrafficHit,
  buildClientIdentity
};
