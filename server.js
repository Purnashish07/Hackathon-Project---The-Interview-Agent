const express = require('express');
const path = require('path');
const crypto = require('crypto');
const { config } = require('dotenv');
const { OpenAI } = require('openai');

config();

const app = express();
const PORT = process.env.PORT || 3000;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const openai = OPENAI_API_KEY ? new OpenAI({ apiKey: OPENAI_API_KEY }) : null;

const sessions = new Map();
const MAX_ANSWERS = 8;

function createSessionId() {
  return crypto.randomBytes(10).toString('hex');
}

function extractJsonContent(text) {
  if (!text || typeof text !== 'string') {
    return null;
  }

  const firstBracket = text.indexOf('{');
  const firstSquare = text.indexOf('[');
  let start = -1;

  if (firstBracket === -1 && firstSquare === -1) {
    return null;
  }

  if (firstBracket === -1) {
    start = firstSquare;
  } else if (firstSquare === -1) {
    start = firstBracket;
  } else {
    start = Math.min(firstBracket, firstSquare);
  }

  try {
    return JSON.parse(text.slice(start));
  } catch (error) {
    return null;
  }
}

function normalizeQuestionArray(rawQuestions) {
  if (!Array.isArray(rawQuestions)) {
    return [];
  }

  return rawQuestions.map((item, index) => {
    const prompt = item.prompt || item.question || item.text || '';
    return {
      id: item.id || `q${index + 1}`,
      prompt: prompt.trim() || `Question ${index + 1}`,
      topic: item.topic || item.category || 'General',
      isFollowUp: item.isFollowUp === true || false
    };
  });
}

function fallbackQuestions(candidate) {
  const skills = candidate.skills || 'technical skills';
  const role = candidate.role || 'Technical Interview';
  const baseTopics = [
    `Core concepts for ${role}`,
    `How you solve problems using ${skills}`,
    `A practical ${role} project you built`,
    `Debugging or optimization techniques`,
    `Your communication and collaboration style`,
    `How you apply your knowledge to a real challenge`,
    `A recent technical decision you made`,
    `Future learning goals for ${role}`
  ];

  return baseTopics.slice(0, MAX_ANSWERS).map((text, index) => ({
    id: `q${index + 1}`,
    prompt: `${text}: please answer in a clear, structured way.`,
    topic: role,
    isFollowUp: false
  }));
}

function fallbackEvaluation(session) {
  const answers = session.answers || [];
  const technicalScore = Math.min(100, 60 + answers.length * 4);
  const communicationScore = Math.min(100, 60 + answers.filter((answer) => answer.text.split(/\s+/).length > 12).length * 5);
  const overallScore = Math.round((technicalScore + communicationScore) / 2);
  return {
    overallScore,
    technicalScore,
    communicationScore,
    strengths: [
      'You engaged with the interview questions and provided thoughtful responses.',
      'Your answers reflected a strong interest in the role and required skills.'
    ],
    improvements: [
      'Try to include more concrete project examples and implementation details.',
      'Work on structuring answers with clear steps and results.'
    ],
    suggestions: 'Practice building clear examples, explain your reasoning step-by-step, and review core concepts for the chosen role.'
  };
}

async function callOpenAI(messages, temperature = 0.7) {
  if (!openai) {
    throw new Error('OpenAI API key is not configured. Set OPENAI_API_KEY in your environment.');
  }

  const response = await openai.chat.completions.create({
    model: 'gpt-3.5-turbo',
    messages,
    temperature,
    max_tokens: 800
  });

  return response.choices?.[0]?.message?.content?.trim() || '';
}

async function generateInterviewQuestions(candidate) {
  try {
    const prompt = `Generate ${MAX_ANSWERS} AI interview questions for a candidate applying as ${candidate.role} with experience level ${candidate.experience} and skills ${candidate.skills}.` +
      ' Return only valid JSON array of objects with keys id, prompt, and topic. Do not include extra explanation.';

    const raw = await callOpenAI([
      { role: 'system', content: 'You are an interview question generator.' },
      { role: 'user', content: prompt }
    ]);

    const parsed = extractJsonContent(raw);
    const questions = normalizeQuestionArray(parsed);
    return questions.length ? questions : fallbackQuestions(candidate);
  } catch (error) {
    console.error('Question generation failed:', error.message);
    return fallbackQuestions(candidate);
  }
}

async function generateFollowUpQuestion(session, currentQuestion, answer) {
  try {
    const prompt = `Based on the candidate answer below, create one follow-up interview question that probes deeper into the same topic.` +
      `
Candidate Role: ${session.candidate.role}` +
      `
Experience: ${session.candidate.experience}` +
      `
Skills: ${session.candidate.skills}` +
      `
Current Question: ${currentQuestion.prompt}` +
      `
Candidate Answer: ${answer}` +
      `
Return only JSON object with id, prompt, and topic.`;

    const raw = await callOpenAI([
      { role: 'system', content: 'You are an intelligent interview follow-up question generator.' },
      { role: 'user', content: prompt }
    ]);

    const parsed = extractJsonContent(raw);
    const questions = normalizeQuestionArray(Array.isArray(parsed) ? parsed : [parsed]);
    const followUp = questions[0];

    if (followUp && followUp.prompt) {
      return {
        ...followUp,
        id: followUp.id || `followup-${currentQuestion.id}-${Date.now()}`,
        isFollowUp: true
      };
    }
  } catch (error) {
    console.error('Follow-up generation failed:', error.message);
  }

  return {
    id: `followup-${currentQuestion.id}-${Date.now()}`,
    prompt: `Can you provide a real-world example or a deeper explanation based on your previous answer about ${currentQuestion.topic || 'this topic'}?`,
    topic: currentQuestion.topic || 'Follow-up',
    isFollowUp: true
  };
}

async function generateFinalEvaluation(session) {
  try {
    const answerDetails = session.answers.map((item, index) => `${index + 1}. Question: ${item.prompt}\nAnswer: ${item.text}`).join('\n\n');
    const prompt = `Evaluate the candidate's interview performance using the following responses.` +
      `\nCandidate Role: ${session.candidate.role}` +
      `\nExperience: ${session.candidate.experience}` +
      `\nSkills: ${session.candidate.skills}` +
      `\n\nResponses:\n${answerDetails}` +
      `\n\nProvide a JSON object with overallScore, technicalScore, communicationScore, strengths (array), improvements (array), suggestions.`;

    const raw = await callOpenAI([
      { role: 'system', content: 'You are an AI interviewer that provides a final evaluation report.' },
      { role: 'user', content: prompt }
    ], 0.6);

    const parsed = extractJsonContent(raw);
    if (parsed && parsed.overallScore != null) {
      return {
        overallScore: Number(parsed.overallScore) || 0,
        technicalScore: Number(parsed.technicalScore) || 0,
        communicationScore: Number(parsed.communicationScore) || 0,
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
        improvements: Array.isArray(parsed.improvements) ? parsed.improvements : [],
        suggestions: typeof parsed.suggestions === 'string' ? parsed.suggestions.trim() : ''
      };
    }
  } catch (error) {
    console.error('Evaluation generation failed:', error.message);
  }

  return fallbackEvaluation(session);
}

app.use(express.json());
app.use(express.static(path.join(__dirname)));

app.post('/api/interview/start', async (req, res) => {
  const { name, email, role, experience, skills } = req.body;

  if (!name || !email || !role || !experience || !skills) {
    return res.status(400).json({ error: 'Missing required candidate details.' });
  }

  const candidate = { name, email, role, experience, skills };
  const questions = await generateInterviewQuestions(candidate);
  const sessionId = createSessionId();
  const session = {
    id: sessionId,
    candidate,
    questions,
    currentIndex: 0,
    answers: [],
    completed: false,
    evaluation: null,
    createdAt: Date.now()
  };

  sessions.set(sessionId, session);

  res.json({
    sessionId,
    question: session.questions[0],
    currentIndex: 0,
    totalQuestions: Math.max(session.questions.length, MAX_ANSWERS)
  });
});

app.get('/api/interview/question', (req, res) => {
  const sessionId = req.query.sessionId;
  if (!sessionId || !sessions.has(sessionId)) {
    return res.status(404).json({ error: 'Interview session not found.' });
  }

  const session = sessions.get(sessionId);
  if (session.completed) {
    return res.json({ completed: true, evaluation: session.evaluation });
  }

  const question = session.questions[session.currentIndex];
  if (!question) {
    return res.status(404).json({ error: 'No question available for this session.' });
  }

  res.json({
    sessionId,
    question,
    currentIndex: session.currentIndex,
    totalQuestions: Math.max(session.questions.length, MAX_ANSWERS),
    completed: false
  });
});

app.get('/api/interview/next-question', (req, res) => {
  const sessionId = req.query.sessionId;
  if (!sessionId || !sessions.has(sessionId)) {
    return res.status(404).json({ error: 'Interview session not found.' });
  }

  const session = sessions.get(sessionId);
  if (session.completed) {
    return res.json({ completed: true, evaluation: session.evaluation });
  }

  const nextIndex = Math.min(session.currentIndex + 1, session.questions.length - 1);
  const question = session.questions[nextIndex];
  if (!question) {
    return res.status(404).json({ error: 'No next question available for this session.' });
  }

  res.json({
    sessionId,
    question,
    currentIndex: nextIndex,
    totalQuestions: Math.max(session.questions.length, MAX_ANSWERS),
    completed: false
  });
});

app.post('/api/interview/answer', async (req, res) => {
  const { sessionId, answer } = req.body;
  if (!sessionId || !answer) {
    return res.status(400).json({ error: 'sessionId and answer are required.' });
  }

  const session = sessions.get(sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Interview session not found.' });
  }

  if (session.completed) {
    return res.status(400).json({ error: 'Interview is already complete.' });
  }

  const currentQuestion = session.questions[session.currentIndex];
  session.answers.push({
    questionId: currentQuestion.id,
    prompt: currentQuestion.prompt,
    topic: currentQuestion.topic,
    answerText: answer,
    text: answer,
    isFollowUp: currentQuestion.isFollowUp || false
  });

  if (!currentQuestion.isFollowUp && session.answers.length < MAX_ANSWERS) {
    const followUp = await generateFollowUpQuestion(session, currentQuestion, answer);
    if (followUp && followUp.prompt) {
      session.questions.splice(session.currentIndex + 1, 0, followUp);
    }
  }

  if (session.answers.length >= MAX_ANSWERS || session.currentIndex + 1 >= session.questions.length) {
    session.completed = true;
    session.evaluation = await generateFinalEvaluation(session);
    return res.json({
      sessionId,
      completed: true,
      evaluation: session.evaluation
    });
  }

  session.currentIndex += 1;
  const nextQuestion = session.questions[session.currentIndex];
  res.json({
    sessionId,
    nextQuestion,
    currentIndex: session.currentIndex,
    totalQuestions: Math.max(session.questions.length, MAX_ANSWERS),
    completed: false
  });
});

app.get('/api/interview/result', (req, res) => {
  const sessionId = req.query.sessionId;
  if (!sessionId || !sessions.has(sessionId)) {
    return res.status(404).json({ error: 'Interview session not found.' });
  }

  const session = sessions.get(sessionId);
  if (!session.completed) {
    return res.status(400).json({ error: 'Interview is not yet complete.' });
  }

  res.json({
    sessionId,
    candidate: session.candidate,
    evaluation: session.evaluation
  });
});

app.get('/api/interview/complete', (req, res) => {
  const sessionId = req.query.sessionId;
  if (!sessionId || !sessions.has(sessionId)) {
    return res.status(404).json({ error: 'Interview session not found.' });
  }

  const session = sessions.get(sessionId);
  res.json({
    sessionId,
    completed: session.completed,
    evaluation: session.completed ? session.evaluation : null
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'ai-interview-agent' });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  if (!OPENAI_API_KEY) {
    console.warn('WARNING: OPENAI_API_KEY is not set. AI generation will use fallback behavior.');
  }
});
