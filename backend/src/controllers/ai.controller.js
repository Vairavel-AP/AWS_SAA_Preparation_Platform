const { generateAiExplanation } = require('../services/ai.service');
const { getRedis } = require('../config/redis');

const AI_RATE_LIMIT = parseInt(process.env.AI_RATE_LIMIT_PER_HOUR) || 50;

exports.getExplanation = async (req, res, next) => {
  try {
    const { questionNumber } = req.params;

    // Per-user rate limit: max AI_RATE_LIMIT calls per hour
    try {
      const redis = getRedis();
      const rateLimitKey = `ai_ratelimit:${req.userId}`;
      const count = await redis.incr(rateLimitKey);
      if (count === 1) {
        await redis.expire(rateLimitKey, 3600); // 1 hour window
      }
      if (count > AI_RATE_LIMIT) {
        return res.status(429).json({
          error: `AI explanation limit reached (${AI_RATE_LIMIT}/hour). Try again later.`,
        });
      }
    } catch (_) {
      // Redis down — allow the request
    }

    const { explanation, source } = await generateAiExplanation(parseInt(questionNumber));

    res.json({ explanation, source, questionNumber: parseInt(questionNumber) });
  } catch (err) {
    next(err);
  }
};
