const { QuestionReport } = require('../models/questionAttempt.model');
const Question = require('../models/question.model');

exports.reportQuestion = async (req, res, next) => {
  try {
    const { questionNumber, reason, description } = req.body;

    // Check question exists
    const question = await Question.findOne({ questionNumber: parseInt(questionNumber) });
    if (!question) return res.status(404).json({ error: 'Question not found' });

    // One report per user per question
    const existing = await QuestionReport.findOne({
      where: { userId: req.userId, questionNumber: parseInt(questionNumber) },
    });
    if (existing) {
      return res.status(409).json({ error: 'You have already reported this question' });
    }

    const report = await QuestionReport.create({
      userId: req.userId,
      questionNumber: parseInt(questionNumber),
      reason,
      description,
    });

    // Increment report count on the question
    await Question.updateOne(
      { questionNumber: parseInt(questionNumber) },
      { $inc: { reportCount: 1 } }
    );

    res.status(201).json({ message: 'Report submitted successfully', reportId: report.id });
  } catch (err) {
    next(err);
  }
};

exports.getMyReports = async (req, res, next) => {
  try {
    const reports = await QuestionReport.findAll({
      where: { userId: req.userId },
      order: [['createdAt', 'DESC']],
    });
    res.json({ reports });
  } catch (err) {
    next(err);
  }
};
