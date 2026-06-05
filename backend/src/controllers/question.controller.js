const Question = require('../models/question.model');

exports.getQuestions = async (req, res, next) => {
  try {
    const {
      topic,
      difficulty,
      page = 1,
      limit = 20,
      search,
    } = req.query;

    const filter = { isActive: true };
    if (topic) filter.topic = topic;
    if (difficulty) filter.difficulty = difficulty;
    if (search) {
      filter.$text = { $search: search };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [questions, total] = await Promise.all([
      Question.find(filter)
        .select('-aiExplanation -storedExplanation')
        .sort({ questionNumber: 1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      Question.countDocuments(filter),
    ]);

    res.json({
      questions,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getQuestionById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const question = await Question.findOne({
      questionNumber: parseInt(id),
      isActive: true,
    }).lean();

    if (!question) return res.status(404).json({ error: 'Question not found' });

    res.json({ question });
  } catch (err) {
    next(err);
  }
};

exports.getTopics = async (req, res, next) => {
  try {
    const topics = await Question.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$topic', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);
    res.json({ topics: topics.map(t => ({ topic: t._id, count: t.count })) });
  } catch (err) {
    next(err);
  }
};

exports.getStats = async (req, res, next) => {
  try {
    const [total, byTopic, byDifficulty] = await Promise.all([
      Question.countDocuments({ isActive: true }),
      Question.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: '$topic', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Question.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: '$difficulty', count: { $sum: 1 } } },
      ]),
    ]);

    res.json({
      total,
      byTopic: byTopic.map(t => ({ topic: t._id, count: t.count })),
      byDifficulty: byDifficulty.map(d => ({ difficulty: d._id, count: d.count })),
    });
  } catch (err) {
    next(err);
  }
};
