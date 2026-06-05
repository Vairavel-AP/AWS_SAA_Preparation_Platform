import { useState, useEffect, useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  ClipboardCheck, Timer, Flag, ChevronLeft, ChevronRight,
  AlertTriangle, Loader2, CheckSquare, Grid3X3, AlertCircle
} from 'lucide-react';
import api from '../services/api';

const EXAM_DURATION = 130 * 60; // 130 minutes in seconds

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

function QuestionGrid({ questions, currentIdx, answers, flagged, onJump }) {
  return (
    <div className="card p-4">
      <h3 className="text-sm font-semibold text-gray-700 mb-3">Question Navigator</h3>
      <div className="grid grid-cols-8 gap-1.5">
        {questions.map((q, i) => {
          const answered = answers[q.questionNumber] != null;
          const isFlagged = flagged.includes(q.questionNumber);
          const isCurrent = i === currentIdx;
          return (
            <button
              key={q.questionNumber}
              onClick={() => onJump(i)}
              className={`w-full aspect-square rounded text-xs font-medium transition-all relative ${
                isCurrent ? 'bg-aws-orange text-white ring-2 ring-aws-orange/30' :
                isFlagged ? 'bg-yellow-100 text-yellow-800 border border-yellow-300' :
                answered ? 'bg-green-100 text-green-800 border border-green-200' :
                'bg-gray-100 text-gray-500 hover:bg-gray-200'
              }`}
            >
              {i + 1}
              {isFlagged && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-yellow-400 rounded-full" />
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-3 space-y-1.5 text-xs text-gray-500">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded bg-green-100 border border-green-200" /> Answered
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded bg-yellow-100 border border-yellow-300" /> Flagged
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded bg-aws-orange" /> Current
        </div>
      </div>
    </div>
  );
}

export default function ExamPage() {
  const navigate = useNavigate();
  const [examState, setExamState] = useState('config'); // config | active | submitting
  const [session, setSession] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [flagged, setFlagged] = useState([]);
  const [timeLeft, setTimeLeft] = useState(EXAM_DURATION);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [showGrid, setShowGrid] = useState(false);

  const startMutation = useMutation({
    mutationFn: () => api.post('/exam/start', {}).then(r => r.data),
    onSuccess: (data) => {
      setSession(data);
      setExamState('active');
      setTimeLeft(EXAM_DURATION);
      setAnswers({});
      setFlagged([]);
      setCurrentIdx(0);
    },
  });

  const submitMutation = useMutation({
    mutationFn: (payload) => api.post('/exam/submit', payload).then(r => r.data),
    onSuccess: (data) => {
      navigate(`/exam/result/${data.sessionId}`, { state: { result: data } });
    },
  });

  const flagMutation = useMutation({
    mutationFn: (payload) => api.post('/exam/flag', payload).then(r => r.data),
    onSuccess: (data) => setFlagged(data.flaggedQuestions),
  });

  // Countdown timer
  useEffect(() => {
    if (examState !== 'active') return;
    if (timeLeft <= 0) {
      handleSubmit(true);
      return;
    }
    const timer = setInterval(() => setTimeLeft(t => t - 1), 1000);
    return () => clearInterval(timer);
  }, [examState, timeLeft]);

  const currentQuestion = session?.questions?.[currentIdx];

  const handleAnswer = (key) => {
    setAnswers(prev => ({ ...prev, [currentQuestion.questionNumber]: key }));
  };

  const handleFlag = () => {
    if (!session) return;
    flagMutation.mutate({
      sessionId: session.sessionId,
      questionNumber: currentQuestion.questionNumber,
    });
  };

  const handleSubmit = useCallback((autoSubmit = false) => {
    if (!session) return;
    setExamState('submitting');
    const timeTaken = EXAM_DURATION - timeLeft;
    submitMutation.mutate({
      sessionId: session.sessionId,
      answers,
      flaggedQuestions: flagged,
      timeTakenSeconds: timeTaken,
    });
  }, [session, answers, flagged, timeLeft, submitMutation]);

  const answeredCount = Object.keys(answers).length;
  const flaggedCount = flagged.length;
  const isCurrentFlagged = currentQuestion && flagged.includes(currentQuestion.questionNumber);
  const timerWarning = timeLeft < 600; // Last 10 minutes

  // ── Config Screen ──
  if (examState === 'config') {
    return (
      <div className="p-8 max-w-2xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <ClipboardCheck size={24} className="text-blue-600" /> Exam Simulation
          </h1>
          <p className="text-gray-500 mt-1">Simulate the real AWS SAA-C03 exam experience</p>
        </div>

        <div className="card p-6 mb-6">
          <h2 className="font-semibold text-gray-900 mb-4">Exam Rules</h2>
          <ul className="space-y-2.5 text-sm text-gray-600">
            {[
              ['🎯', '65 randomly selected questions from the full question bank'],
              ['⏱️', '130 minutes total exam time'],
              ['🚩', 'You can flag questions for review and come back later'],
              ['⚠️', 'You can report incorrect/unclear questions'],
              ['❌', 'No answer hints — results shown only after submission'],
              ['✅', 'Passing score: 72% (47/65 questions)'],
              ['📊', 'Detailed topic-wise breakdown after submission'],
            ].map(([icon, text]) => (
              <li key={text} className="flex items-start gap-2">
                <span>{icon}</span>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <button
          onClick={() => startMutation.mutate()}
          disabled={startMutation.isPending}
          className="btn-primary w-full flex items-center justify-center gap-2 text-base py-3"
        >
          {startMutation.isPending ? (
            <><Loader2 size={18} className="animate-spin" /> Generating Exam...</>
          ) : (
            <><ClipboardCheck size={18} /> Start Exam</>
          )}
        </button>
      </div>
    );
  }

  // ── Active Exam ──
  return (
    <div className="flex h-full">
      {/* Main exam area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium text-gray-700">
              Question {currentIdx + 1} / {session.totalQuestions}
            </span>
            <span className="text-xs text-gray-400">
              {answeredCount} answered · {flaggedCount} flagged
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Timer */}
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-mono font-bold text-sm ${
              timerWarning ? 'bg-red-100 text-red-700 animate-pulse' : 'bg-gray-100 text-gray-700'
            }`}>
              <Timer size={14} />
              {formatTime(timeLeft)}
            </div>

            {/* Grid toggle */}
            <button
              onClick={() => setShowGrid(!showGrid)}
              className="btn-secondary flex items-center gap-1.5 text-sm py-1.5 px-3"
            >
              <Grid3X3 size={14} /> Navigator
            </button>

            <button
              onClick={() => setShowSubmitConfirm(true)}
              className="btn-primary flex items-center gap-1.5 text-sm py-1.5 px-3"
            >
              <CheckSquare size={14} /> Submit
            </button>
          </div>
        </div>

        {/* Scrollable question area */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-2xl mx-auto">
            {/* Question header */}
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs bg-blue-50 text-blue-700 px-2 py-1 rounded-full font-medium mb-2">
                  {currentQuestion?.topic}
                </span>
                <p className="text-gray-900 font-medium leading-relaxed">
                  <span className="text-gray-400 text-sm mr-2">#{currentQuestion?.questionNumber}</span>
                  {currentQuestion?.questionText}
                </p>
              </div>
              <button
                onClick={handleFlag}
                className={`shrink-0 flex items-center gap-1 text-sm px-3 py-1.5 rounded-lg border transition-all ${
                  isCurrentFlagged
                    ? 'bg-yellow-100 text-yellow-700 border-yellow-300'
                    : 'bg-white text-gray-500 border-gray-200 hover:border-yellow-400 hover:text-yellow-600'
                }`}
              >
                <Flag size={14} /> {isCurrentFlagged ? 'Flagged' : 'Flag'}
              </button>
            </div>

            {/* Options */}
            <div className="space-y-2.5">
              {currentQuestion?.options?.map((opt) => {
                const isSelected = answers[currentQuestion.questionNumber] === opt.key;
                return (
                  <button
                    key={opt.key}
                    onClick={() => handleAnswer(opt.key)}
                    className={`option-btn ${isSelected ? 'option-selected' : 'option-default'}`}
                  >
                    <span className="flex items-center gap-3">
                      <span className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-xs font-bold shrink-0 transition-all ${
                        isSelected ? 'border-aws-orange bg-aws-orange text-white' : 'border-gray-300'
                      }`}>
                        {opt.key}
                      </span>
                      {opt.text}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Navigation */}
            <div className="flex justify-between mt-6">
              <button
                onClick={() => setCurrentIdx(i => i - 1)}
                disabled={currentIdx === 0}
                className="btn-secondary flex items-center gap-2"
              >
                <ChevronLeft size={16} /> Previous
              </button>
              {currentIdx < session.questions.length - 1 ? (
                <button
                  onClick={() => setCurrentIdx(i => i + 1)}
                  className="btn-primary flex items-center gap-2"
                >
                  Next <ChevronRight size={16} />
                </button>
              ) : (
                <button
                  onClick={() => setShowSubmitConfirm(true)}
                  className="btn-primary flex items-center gap-2"
                >
                  <CheckSquare size={16} /> Finish Exam
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Side grid */}
      {showGrid && (
        <div className="w-72 border-l border-gray-200 bg-white p-4 overflow-y-auto shrink-0">
          <QuestionGrid
            questions={session.questions}
            currentIdx={currentIdx}
            answers={answers}
            flagged={flagged}
            onJump={setCurrentIdx}
          />
        </div>
      )}

      {/* Submit confirmation modal */}
      {showSubmitConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-orange-100 rounded-lg">
                <AlertCircle size={20} className="text-aws-orange" />
              </div>
              <h3 className="font-bold text-gray-900 text-lg">Submit Exam?</h3>
            </div>

            <div className="space-y-2 text-sm text-gray-600 mb-5">
              <p>You have <strong>{answeredCount}</strong> of {session.totalQuestions} questions answered.</p>
              {answeredCount < session.totalQuestions && (
                <p className="text-orange-600 flex items-center gap-1">
                  <AlertTriangle size={14} />
                  {session.totalQuestions - answeredCount} questions unanswered — they will be marked wrong.
                </p>
              )}
              {flaggedCount > 0 && (
                <p className="text-yellow-600">{flaggedCount} questions are still flagged for review.</p>
              )}
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowSubmitConfirm(false)}
                className="btn-secondary flex-1"
              >
                Review More
              </button>
              <button
                onClick={() => { setShowSubmitConfirm(false); handleSubmit(); }}
                disabled={submitMutation.isPending}
                className="btn-primary flex-1 flex items-center justify-center gap-2"
              >
                {submitMutation.isPending && <Loader2 size={16} className="animate-spin" />}
                Submit Final
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
