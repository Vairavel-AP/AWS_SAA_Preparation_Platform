const mongoose = require('mongoose');

const optionSchema = new mongoose.Schema({
  key: { type: String, required: true },   // A, B, C, D
  text: { type: String, required: true },
}, { _id: false });

const questionSchema = new mongoose.Schema({
  questionNumber: { type: Number, required: true, unique: true, index: true },

  questionText: { type: String, required: true },

  options: [optionSchema],

  correctAnswer: { type: String, required: true },   // A, B, C, or D

  // Explanation from the TXT answer file
  storedExplanation: { type: String, default: '' },

  // AI-generated explanation (cached here permanently after first generation)
  aiExplanation: { type: String, default: '' },
  aiExplanationGeneratedAt: { type: Date },

  // Metadata
  topic: {
    type: String,
    enum: [
      'S3 / Storage',
      'EC2 / Compute',
      'Networking / VPC',
      'Database',
      'Serverless / Lambda',
      'Messaging / Queuing',
      'Security / IAM',
      'Migration',
      'Monitoring / Logging',
      'Cost Optimization',
      'High Availability / DR',
      'General',
    ],
    default: 'General',
  },

  difficulty: {
    type: String,
    enum: ['easy', 'medium', 'hard'],
    default: 'medium',
  },

  tags: [{ type: String }],

  // Source tracking
  source: {
    type: String,
    enum: ['pdf', 'txt', 'manual'],
    default: 'txt',
  },

  // Report/flag metadata
  reportCount: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
  isPremium: { type: Boolean, default: false },   // locked in original PDF

}, {
  timestamps: true,
  collection: 'questions',
});

// Indexes for fast exam queries
questionSchema.index({ topic: 1, isActive: 1 });
questionSchema.index({ difficulty: 1, isActive: 1 });
questionSchema.index({ isActive: 1, questionNumber: 1 });

const Question = mongoose.model('Question', questionSchema);

module.exports = Question;
