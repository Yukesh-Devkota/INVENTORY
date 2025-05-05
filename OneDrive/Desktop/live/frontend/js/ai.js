let conversationHistory = [];

async function getAnswer(question, resumeText = '', role = '', knowledgeDomain = 'General', interviewType = 'General', aiModel = 'GPT-4o') {
  // Construct system message with user-provided context
  const systemMessage = {
    role: 'system',
    content: `You are a job candidate answering interview questions. Provide concise, professional, and human-like answers as if you are the candidate. Incorporate the following context where relevant: 
      - Resume: ${resumeText || 'No resume provided.'}
      - Role: ${role || 'No specific role provided.'}
      - Knowledge Domain/Specialization: ${knowledgeDomain}
      - Interview Type: ${interviewType}
      - AI Model: ${aiModel}. Do not mention that you are an AI or language model. Focus on delivering answers that align with typical business development career goals and experiences unless another domain is specified.`
  };

  // Ensure conversationHistory starts with the system message
  if (!conversationHistory.some(msg => msg.role === 'system')) {
    conversationHistory = [systemMessage];
  }

  conversationHistory.push({ role: 'user', content: question });

  const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  const apiUrl = isLocal 
    ? 'http://localhost:3000/api/getAnswer' 
    : '/.netlify/functions/getAnswer';

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        question,
        conversationHistory
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Request failed: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    const answer = data.answer || 'No answer.';
    conversationHistory.push({ role: 'assistant', content: answer });
    return { answer, feedback: generateFeedback(answer) };
  } catch (error) {
    console.error('API Error:', error);
    const fallbackAnswer = 'I’m sorry, I couldn’t fetch an answer right now. Please try again later.';
    conversationHistory.push({ role: 'assistant', content: fallbackAnswer });
    return { answer: fallbackAnswer, feedback: generateFeedback(fallbackAnswer) };
  }
}

function generateFeedback(answer) {
  let feedback = {
    clarity: '',
    structure: '',
    relevance: '',
    tips: []
  };

  const words = answer.split(' ').length;
  const fillerWords = ['um', 'uh', 'like', 'you know'];
  const fillerCount = fillerWords.reduce((count, filler) => 
    count + (answer.toLowerCase().split(filler).length - 1), 0);
  feedback.clarity = words < 20 ? 'Your answer is too short. Try to elaborate more.' :
                    fillerCount > 2 ? 'You used filler words (e.g., "um", "uh") too often. Try to speak more confidently.' :
                    'Your answer is clear and well-spoken.';

  const hasStructure = answer.toLowerCase().includes('for example') || 
                      answer.toLowerCase().includes('first') || 
                      answer.toLowerCase().includes('then');
  feedback.structure = hasStructure ? 'Good structure! You used examples or a clear sequence.' :
                      'Try to structure your answer better. Use the STAR method (Situation, Task, Action, Result) for behavioral questions.';

  feedback.relevance = answer.length > 10 ? 'Your answer seems relevant.' :
                       'Your answer is too brief to assess relevance. Provide more details.';

  if (words < 20) feedback.tips.push('Elaborate more by providing specific examples.');
  if (fillerCount > 2) feedback.tips.push('Reduce filler words to sound more confidently.');
  if (!hasStructure) feedback.tips.push('Use the STAR method to organize your thoughts.');

  return feedback;
}

function renderRating() {
  const ratingDiv = document.getElementById('rating');
  if (ratingDiv) {
    ratingDiv.innerHTML = 'Rate: ' + [1, 2, 3, 4, 5].map(n => 
      `<span class="star" data-value="${n}">★</span>`).join('');
    ratingDiv.querySelectorAll('.star').forEach(star => {
      star.addEventListener('click', () => {
        const value = star.dataset.value;
        ratingDiv.querySelectorAll('.star').forEach(s => s.classList.toggle('active', s.dataset.value <= value));
      });
    });
  }
}

// Popup Logic (Added at the end to integrate with the existing script)
document.addEventListener('DOMContentLoaded', () => {
  const popup = document.getElementById('interviewPopup');
  const launchBtn = document.getElementById('launchBtn');
  const resumeFile = document.getElementById('resumeFile');
  const jobRole = document.getElementById('jobRole');
  const companyName = document.getElementById('companyName');

  if (popup) popup.style.display = 'flex';

  launchBtn.addEventListener('click', () => {
    window.jobRole = jobRole.value || '';
    window.companyName = companyName.value || '';

    if (resumeFile.files.length > 0) {
      const file = resumeFile.files[0];
      const reader = new FileReader();
      reader.onload = (e) => {
        window.resumeText = e.target.result;
      };
      reader.readAsText(file);
    } else {
      window.resumeText = '';
    }

    if (popup) popup.style.display = 'none';
    const startBtn = document.getElementById('startBtn');
    if (startBtn) startBtn.removeAttribute('disabled');
  });
});