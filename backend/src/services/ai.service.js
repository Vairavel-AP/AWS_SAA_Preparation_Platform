const Anthropic = require('@anthropic-ai/sdk');
const { getRedis } = require('../config/redis');
const Question = require('../models/question.model');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const CACHE_TTL = parseInt(process.env.REDIS_TTL) || 2592000; // 30 days

function buildPrompt(question) {
  const optionsList = question.options
    .map(o => `${o.key}. ${o.text}`)
    .join('\n');

  return `You are an expert AWS Solutions Architect instructor. Explain the following AWS SAA-C03 exam question in a clear, educational way.

Question #${question.questionNumber}:
${question.questionText}

Options:
${optionsList}

Correct Answer: ${question.correctAnswer}. ${question.options.find(o => o.key === question.correctAnswer)?.text}

${question.storedExplanation ? `Reference Explanation:\n${question.storedExplanation}` : ''}

Please provide:
1. **Why the correct answer is right** — explain the AWS service/concept in depth
2. **Why each wrong answer is incorrect** — briefly explain why each distractor is wrong
3. **Key AWS concept to remember** — a concise takeaway for the exam
4. **Real-world analogy** (optional but helpful) — if applicable

Format your response with clear markdown headings. Be concise but thorough. Focus on what a student needs to remember for the SAA-C03 exam.`;
}

async function generateAiExplanation(questionNumber) {
  const cacheKey = `ai_explanation:${questionNumber}`;

  try {
    // 1. Check Redis cache first
    const redis = getRedis();
    const cached = await redis.get(cacheKey);
    if (cached) {
      return { explanation: cached, source: 'cache' };
    }
  } catch (redisErr) {
    console.warn('Redis unavailable, proceeding without cache:', redisErr.message);
  }

  // 2. Check if already stored in MongoDB
  const question = await Question.findOne({ questionNumber: parseInt(questionNumber) }).lean();
  if (!question) throw new Error('Question not found');

  if (question.aiExplanation) {
    // Store in Redis for next time
    try {
      const redis = getRedis();
      await redis.setex(cacheKey, CACHE_TTL, question.aiExplanation);
    } catch (_) {}
    return { explanation: question.aiExplanation, source: 'database' };
  }

  // 3. Generate with Claude
  const prompt = buildPrompt(question);

  const message = await client.messages.create({
    model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514',
    max_tokens: 1500,
    messages: [{ role: 'user', content: prompt }],
  });

  const explanation = message.content[0].text;

  // 4. Save to MongoDB permanently
  await Question.updateOne(
    { questionNumber: parseInt(questionNumber) },
    {
      aiExplanation: explanation,
      aiExplanationGeneratedAt: new Date(),
    }
  );

  // 5. Cache in Redis
  try {
    const redis = getRedis();
    await redis.setex(cacheKey, CACHE_TTL, explanation);
  } catch (_) {}

  return { explanation, source: 'generated' };
}

module.exports = { generateAiExplanation };
