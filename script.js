const API_BASE = 'http://127.0.0.1:3000/api/interview';
const MAX_QUESTIONS = 8;

function getSavedCandidate(key) {
  return localStorage.getItem(key) || '';
}

function getSessionId() {
  return localStorage.getItem('interviewSessionId');
}

function saveSessionId(sessionId) {
  localStorage.setItem('interviewSessionId', sessionId);
}

function showError(message) {
  alert(message || 'Something went wrong. Please try again.');
}

async function apiGet(path, params = {}) {
  const url = new URL(`${window.location.origin}${API_BASE}${path}`);
  Object.keys(params).forEach((key) => url.searchParams.append(key, params[key]));
  const response = await fetch(url.toString());
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || 'Request failed');
  return body;
}

async function apiPost(path, payload) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || 'Request failed');
  return body;
}

function renderQuestion(question, currentIndex, totalQuestions) {
  const questionText = document.getElementById('questionText');
  const progressNumber = document.getElementById('progressNumber');
  const progressFill = document.querySelector('.progress-fill');
  const questionCounter = document.querySelector('.question-count span');
  const candidateInfo = document.getElementById('candidateInfo');

  if (questionText) questionText.textContent = question.prompt || 'No question available.';
  if (progressNumber) progressNumber.textContent = `${Math.min(currentIndex + 1, totalQuestions)} / ${totalQuestions}`;
  if (questionCounter) questionCounter.textContent = Math.min(currentIndex + 1, totalQuestions);
  if (progressFill) {
    const progress = ((currentIndex + 1) / totalQuestions) * 100;
    progressFill.style.width = `${Math.min(progress, 100)}%`;
  }
  if (candidateInfo) {
    candidateInfo.textContent = `${question.topic || 'Technical Interview'} • ${getSavedCandidate('candidateRole') || 'Technical Interview'}`;
  }
}

async function loadCurrentQuestion() {
  const sessionId = getSessionId();
  if (!sessionId) {
    window.location.href = 'interview.html';
    return null;
  }

  const response = await apiGet('/question', { sessionId });
  if (response.completed) {
    window.location.href = 'result.html';
    return null;
  }

  return response;
}

async function submitAnswer(answerText) {
  const sessionId = getSessionId();
  if (!sessionId) throw new Error('Interview session is missing.');
  return apiPost('/answer', { sessionId, answer: answerText });
}

function initializeInterviewScreen() {
  const submitButton = document.getElementById('submitAnswer');
  const answerBox = document.querySelector('textarea');
  if (!submitButton || !answerBox) return;

  loadCurrentQuestion()
    .then((data) => {
      if (!data) return;
      renderQuestion(data.question, data.currentIndex, data.totalQuestions || MAX_QUESTIONS);
    })
    .catch((error) => {
      showError(error.message);
      window.location.href = 'interview.html';
    });

  submitButton.addEventListener('click', async () => {
    const answer = answerBox.value.trim();
    if (!answer) {
      showError('Please write your answer first.');
      return;
    }

    try {
      const result = await submitAnswer(answer);
      if (result.completed) {
        window.location.href = 'result.html';
        return;
      }

      answerBox.value = '';
      renderQuestion(result.nextQuestion, result.currentIndex, result.totalQuestions || MAX_QUESTIONS);
    } catch (error) {
      showError(error.message);
    }
  });
}

function renderResultPage() {
  const sessionId = getSessionId();
  if (!sessionId) {
    window.location.href = 'interview.html';
    return;
  }

  apiGet('/result', { sessionId })
    .then((response) => {
      const candidate = response.candidate || {};
      const evaluation = response.evaluation || {};

      document.getElementById('resultName').textContent = candidate.name || getSavedCandidate('candidateName') || '-';
      document.getElementById('resultRole').textContent = candidate.role || getSavedCandidate('candidateRole') || '-';
      document.getElementById('resultExperience').textContent = candidate.experience || getSavedCandidate('candidateExperience') || '-';
      document.getElementById('resultSkills').textContent = candidate.skills || getSavedCandidate('candidateSkills') || '-';

      const overallScoreElement = document.getElementById('overallScore');
      if (overallScoreElement) {
        overallScoreElement.innerHTML = `${evaluation.overallScore || 0}<span>/100</span>`;
      }

      const scoreMessage = document.getElementById('scoreMessage');
      if (scoreMessage) scoreMessage.textContent = evaluation.suggestions || 'Interview evaluation is ready.';

      const technicalScore = document.getElementById('technicalScore');
      if (technicalScore) technicalScore.textContent = `${evaluation.technicalScore || 0}%`;

      const technicalSummary = document.getElementById('technicalSummary');
      if (technicalSummary) technicalSummary.textContent = evaluation.strengths?.[0] || 'Technical evaluation is available.';

      const communicationScore = document.getElementById('communicationScore');
      if (communicationScore) communicationScore.textContent = `${evaluation.communicationScore || 0}%`;

      const communicationSummary = document.getElementById('communicationSummary');
      if (communicationSummary) communicationSummary.textContent = evaluation.improvements?.[0] || 'Communication evaluation is available.';

      const strengthList = document.getElementById('strengthList');
      if (strengthList) {
        strengthList.innerHTML = (evaluation.strengths || []).map((item) => `<li>${item}</li>`).join('');
      }

      const improvementList = document.getElementById('improvementList');
      if (improvementList) {
        improvementList.innerHTML = (evaluation.improvements || []).map((item) => `<li>${item}</li>`).join('');
      }
    })
    .catch((error) => {
      showError(error.message);
      window.location.href = 'interview.html';
    });
}

if (document.getElementById('questionText') || document.getElementById('submitAnswer')) {
  initializeInterviewScreen();
}

if (document.getElementById('resultName')) {
  renderResultPage();
}

