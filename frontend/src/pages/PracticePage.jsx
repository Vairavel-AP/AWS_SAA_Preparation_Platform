import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import ReactMarkdown from 'react-markdown';
import {
  BookOpen, ChevronRight, ChevronLeft, Sparkles, AlertTriangle,
  CheckCircle2, XCircle, Loader2, Filter, RotateCcw, Flag
} from 'lucide-react';
import api from '../services/api';

const TOPICS = [
  'All Topics',
  'S3 / Storage', 'EC2 / Compute', 'Networking / VPC',
  'Database', 'Serverless / Lambda', 'Messaging / Queuing',
  'Security / IAM', 'Migration', 'Monitoring / Logging',
  'Cost Optimization', 'High Availability / DR',
];

function ReportModal({ questionNumber, onClose, onSubmit }) {
  const [reason, setReason] = useState('wrong_answer');
  const [description, setDescription] = useState('');

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl">
        <h3 className="font-bold text-gray-900 mb-4">Report Question #{questionNumber}</h3>
        <div className="space-y-3 mb-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
            <select
              value={reason}
              onChange={e => setReason(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
            >
              <option value="wrong_answer">Wrong answer key</option>
              <option value="unclear_question">Unclear question</option>
              <option value="outdated_content">Outdated content</option>
              <option value="typo">Typo / formatting issue</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Details (optional)</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={3}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none"
              placeholder="Describe the issue..."
            />
          </div>
        </div>
        <div className="flex gap-3">
          <button onClick={onClose} className="btn-secondary flex-1">Cancel</button>
          <button onClick={() => onSubmit(reason, description)} className="btn-danger flex-1">Submit Report</button>
        </div>
      </div>
    </div>
  );
}

export default function PracticePage() {
  const [config, setConfig] = useState({ topic: 'All Topics', difficulty: '', count: 20, onlyWrong: false });
  const [session, setSession] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [aiExplanation, setAiExplanation] = useState(null);
  const [loadingAI, setLoadingAI] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reportedQuestions, setReportedQuestions] = useState(new Set());

  const startMutation = useMutation({
    mutationFn: (cfg) => api.post('/practice/start', cfg).then(r => r.data),
    onSuccess: (data) => {
      setSession(data);
      setCurrentIdx(0);
      setSelectedAnswer(null);
      setFeedback(null);
      setAiExplanation(null);
    },
  });

  const answerMutation = useMutation({
    mutationFn: (payload) => api.post('/practice/answer', payload).then(r => r.data),
    onSuccess: (data) => {
      setFeedback(data);
      if (data.hasAiExplanation) fetchAiExplanation(true);
    },
  });

  const reportMutation = useMutation({
    mutationFn: (payload) => api.post('/reports', payload).then(r => r.data),
    onSuccess: () => {
      const q = currentQuestion;
      setReportedQuestions(prev => new Set([...prev, q.questionNumber]));
      setShowReport(false);
    },
  });

  const currentQuestion = session?.questions?.[currentIdx];

  const fetchAiExplanation = async (fromCache = false) => {
    if (!currentQuestion) return;
    setLoadingAI(true);
    try {
      const { data } = await api.get(`/ai/explain/${currentQuestion.questionNumber}`);
      setAiExplanation(data.explanation);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingAI(false);
    }
  };

  const handleStart = () => {
    const payload = {
      topic: config.topic === 'All Topics' ? undefined : config.topic,
      difficulty: config.difficulty || undefined,
      count: config.count,
      onlyWrong: config.onlyWrong,
    };
    startMutation.mutate(payload);
  };

  const handleAnswer = (key) => {
    if (feedback) return;
    setSelectedAnswer(key);
    answerMutation.mutate({
      sessionId: session.sessionId,
      questionNumber: currentQuestion.questionNumber,
      selectedAnswer: key,
    });
  };

  const handleNext = () => {
    if (currentIdx < session.questions.length - 1) {
      setCurrentIdx(i => i + 1);
      setSelectedAnswer(null);
      setFeedback(null);
      setAiExplanation(null);
    }
  };

  const handlePrev = () => {
    if (currentIdx > 0) {
      setCurrentIdx(i => i - 1);
      setSelectedAnswer(null);
      setFeedback(null);
      setAiExplanation(null);
    }
  };

  const handleReset = () => {
    setSession(null);
    setCurrentIdx(0);
    setSelectedAnswer(null);
    setFeedback(null);
    setAiExplanation(null);
  };

  // ── Config Screen ──
  if (!session) {
    return (
      <div className="p-8 max-w-2xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <BookOpen size={24} className="text-aws-orange" /> Practice Mode
          </h1>
          <p className="text-gray-500 mt-1">Study with instant feedback and AI-powered explanations</p>
        </div>

        <div className="card p-6 space-y-5">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2">
            <Filter size={16} /> Configure Your Session
          </h2>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Topic</label>
            <div className="flex flex-wrap gap-2">
              {TOPICS.map(t => (
                <button
                  key={t}
                  onClick={() => setConfig(c => ({ ...c, topic: t }))}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-all ${
                    config.topic === t
                      ? 'bg-aws-orange text-white border-aws-orange'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-aws-orange'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Difficulty</label>
              <select
                value={config.difficulty}
                onChange={e => setConfig(c => ({ ...c, difficulty: e.target.value }))}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
              >
                <option value="">All Difficulties</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Questions: {config.count}
              </label>
              <input
                type="range" min={5} max={50} step={5} value={config.count}
                onChange={e => setConfig(c => ({ ...c, count: parseInt(e.target.value) }))}
                className="w-full mt-2"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.onlyWrong}
              onChange={e => setConfig(c => ({ ...c, onlyWrong: e.target.checked }))}
              className="w-4 h-4 accent-aws-orange"
            />
            <span className="text-sm text-gray-700">Only show questions I got wrong previously</span>
          </label>

          <button
            onClick={handleStart}
            disabled={startMutation.isPending}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            {startMutation.isPending && <Loader2 size={16} className="animate-spin" />}
            Start Practice Session ({config.count} Questions)
          </button>
        </div>
      </div>
    );
  }

  // ── Practice Screen ──
  const progress = ((currentIdx + 1) / session.questions.length) * 100;

  return (
    <div className="p-8 max-w-3xl mx-auto">
      {/* Progress bar */}
      <div className="mb-6">
        <div className="flex justify-between text-sm text-gray-500 mb-2">
          <span className="font-medium">Question {currentIdx + 1} of {session.questions.length}</span>
          <div className="flex items-center gap-3">
            <span className="text-xs bg-orange-100 text-aws-orange px-2 py-0.5 rounded-full font-medium">
              {currentQuestion?.topic}
            </span>
            <button onClick={handleReset} className="text-gray-400 hover:text-gray-600">
              <RotateCcw size={14} />
            </button>
          </div>
        </div>
        <div className="w-full bg-gray-100 rounded-full h-2">
          <div
            className="bg-aws-orange h-2 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Question card */}
      <div className="card p-6 mb-4">
        <div className="flex items-start justify-between gap-4 mb-5">
          <p className="text-gray-900 font-medium leading-relaxed">
            <span className="text-gray-400 text-sm mr-2">Q{currentQuestion?.questionNumber}.</span>
            {currentQuestion?.questionText}
          </p>
          <button
            onClick={() => setShowReport(true)}
            disabled={reportedQuestions.has(currentQuestion?.questionNumber)}
            className={`shrink-0 p-1.5 rounded-lg transition-colors ${
              reportedQuestions.has(currentQuestion?.questionNumber)
                ? 'text-gray-300'
                : 'text-gray-400 hover:text-red-500 hover:bg-red-50'
            }`}
            title="Report this question"
          >
            <Flag size={15} />
          </button>
        </div>

        {/* Options */}
        <div className="space-y-2.5">
          {currentQuestion?.options?.map((opt) => {
            let cls = 'option-btn option-default';
            if (feedback) {
              if (opt.key === feedback.correctAnswer) cls = 'option-btn option-correct';
              else if (opt.key === selectedAnswer && !feedback.isCorrect) cls = 'option-btn option-incorrect';
              else cls = 'option-btn border-gray-200 bg-gray-50 text-gray-500';
            } else if (selectedAnswer === opt.key) {
              cls = 'option-btn option-selected';
            }

            return (
              <button
                key={opt.key}
                onClick={() => handleAnswer(opt.key)}
                disabled={!!feedback || answerMutation.isPending}
                className={cls}
              >
                <span className="inline-flex items-center gap-3">
                  <span className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-xs font-bold shrink-0 ${
                    feedback && opt.key === feedback.correctAnswer ? 'border-green-500 bg-green-500 text-white' :
                    feedback && opt.key === selectedAnswer && !feedback.isCorrect ? 'border-red-400 bg-red-400 text-white' :
                    selectedAnswer === opt.key ? 'border-aws-orange bg-aws-orange text-white' :
                    'border-gray-300'
                  }`}>
                    {opt.key}
                  </span>
                  {opt.text}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Feedback panel */}
      {feedback && (
        <div className={`card p-5 mb-4 border-l-4 ${feedback.isCorrect ? 'border-green-500' : 'border-red-400'}`}>
          <div className="flex items-center gap-2 mb-2">
            {feedback.isCorrect
              ? <CheckCircle2 size={18} className="text-green-600" />
              : <XCircle size={18} className="text-red-500" />}
            <span className={`font-semibold ${feedback.isCorrect ? 'text-green-700' : 'text-red-600'}`}>
              {feedback.isCorrect ? 'Correct!' : `Incorrect — Answer: ${feedback.correctAnswer}. ${feedback.correctAnswerText}`}
            </span>
          </div>

          {feedback.storedExplanation && (
            <p className="text-sm text-gray-600 leading-relaxed mb-3 pl-7">
              {feedback.storedExplanation.slice(0, 300)}
              {feedback.storedExplanation.length > 300 ? '...' : ''}
            </p>
          )}

          {/* AI Explanation button */}
          {!aiExplanation && (
            <button
              onClick={() => fetchAiExplanation(false)}
              disabled={loadingAI}
              className="ml-7 flex items-center gap-2 text-sm font-medium text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 px-3 py-1.5 rounded-lg transition-colors"
            >
              {loadingAI
                ? <Loader2 size={14} className="animate-spin" />
                : <Sparkles size={14} />}
              {loadingAI ? 'Generating AI explanation...' : 'Get AI Explanation (Claude)'}
            </button>
          )}

          {/* AI Explanation content */}
          {aiExplanation && (
            <div className="mt-4 pt-4 border-t border-gray-100">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles size={16} className="text-purple-600" />
                <span className="text-sm font-semibold text-purple-700">AI Explanation</span>
                <span className="text-xs bg-purple-100 text-purple-600 px-2 py-0.5 rounded-full">Powered by Claude</span>
              </div>
              <div className="prose prose-sm max-w-none text-gray-700">
                <ReactMarkdown>{aiExplanation}</ReactMarkdown>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <button onClick={handlePrev} disabled={currentIdx === 0} className="btn-secondary flex items-center gap-2">
          <ChevronLeft size={16} /> Previous
        </button>

        {currentIdx < session.questions.length - 1 ? (
          <button onClick={handleNext} className="btn-primary flex items-center gap-2">
            Next <ChevronRight size={16} />
          </button>
        ) : (
          <button onClick={handleReset} className="btn-primary flex items-center gap-2">
            <RotateCcw size={16} /> New Session
          </button>
        )}
      </div>

      {/* Report modal */}
      {showReport && (
        <ReportModal
          questionNumber={currentQuestion?.questionNumber}
          onClose={() => setShowReport(false)}
          onSubmit={(reason, description) => {
            reportMutation.mutate({
              questionNumber: currentQuestion.questionNumber,
              reason,
              description,
            });
          }}
        />
      )}
    </div>
  );
}
