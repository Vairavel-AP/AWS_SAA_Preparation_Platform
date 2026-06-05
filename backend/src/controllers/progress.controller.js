const { QuestionAttempt } = require('../models/questionAttempt.model');
const ExamSession = require('../models/examSession.model');
const { sequelize } = require('../config/postgres');
const { QueryTypes } = require('sequelize');

exports.getOverallProgress = async (req, res, next) => {
  try {
    const userId = req.userId;

    const [totalAttempts, examSessions] = await Promise.all([
      QuestionAttempt.findAll({
        where: { userId },
        attributes: [
          [sequelize.fn('COUNT', sequelize.col('id')), 'total'],
          [sequelize.fn('SUM', sequelize.literal('CASE WHEN is_correct THEN 1 ELSE 0 END')), 'correct'],
        ],
        raw: true,
      }),
      ExamSession.findAll({
        where: { userId, mode: 'exam', status: 'completed' },
        attributes: ['score', 'totalQuestions', 'completedAt'],
        order: [['completedAt', 'DESC']],
        limit: 10,
      }),
    ]);

    const stats = totalAttempts[0];
    const total = parseInt(stats.total) || 0;
    const correct = parseInt(stats.correct) || 0;

    res.json({
      totalAttempted: total,
      totalCorrect: correct,
      overallAccuracy: total > 0 ? Math.round((correct / total) * 100) : 0,
      examHistory: examSessions.map(s => ({
        score: s.score,
        totalQuestions: s.totalQuestions,
        percentage: Math.round((s.score / s.totalQuestions) * 100),
        passed: Math.round((s.score / s.totalQuestions) * 100) >= 72,
        completedAt: s.completedAt,
      })),
    });
  } catch (err) {
    next(err);
  }
};

exports.getTopicProgress = async (req, res, next) => {
  try {
    const userId = req.userId;

    const topicStats = await sequelize.query(`
      SELECT
        topic,
        COUNT(*) as total,
        SUM(CASE WHEN is_correct THEN 1 ELSE 0 END) as correct,
        ROUND(100.0 * SUM(CASE WHEN is_correct THEN 1 ELSE 0 END) / COUNT(*), 1) as accuracy
      FROM question_attempts
      WHERE user_id = :userId
        AND topic IS NOT NULL
      GROUP BY topic
      ORDER BY accuracy ASC
    `, {
      replacements: { userId },
      type: QueryTypes.SELECT,
    });

    res.json({ topics: topicStats });
  } catch (err) {
    next(err);
  }
};

exports.getWeakTopics = async (req, res, next) => {
  try {
    const userId = req.userId;

    const weakTopics = await sequelize.query(`
      SELECT
        topic,
        COUNT(*) as total,
        SUM(CASE WHEN is_correct THEN 1 ELSE 0 END) as correct,
        ROUND(100.0 * SUM(CASE WHEN is_correct THEN 1 ELSE 0 END) / COUNT(*), 1) as accuracy
      FROM question_attempts
      WHERE user_id = :userId
        AND topic IS NOT NULL
      GROUP BY topic
      HAVING COUNT(*) >= 3
      ORDER BY accuracy ASC
      LIMIT 5
    `, {
      replacements: { userId },
      type: QueryTypes.SELECT,
    });

    res.json({ weakTopics });
  } catch (err) {
    next(err);
  }
};

exports.getQuestionHistory = async (req, res, next) => {
  try {
    const { questionNumber } = req.params;

    const attempts = await QuestionAttempt.findAll({
      where: { userId: req.userId, questionNumber: parseInt(questionNumber) },
      order: [['createdAt', 'DESC']],
      limit: 10,
    });

    res.json({ attempts });
  } catch (err) {
    next(err);
  }
};
