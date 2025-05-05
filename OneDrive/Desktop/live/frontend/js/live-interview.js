// Global error handler
window.addEventListener('error', (event) => {
  console.error('Global error:', event.message, event.filename, event.lineno);
  event.preventDefault();
});

window.addEventListener('unhandledrejection', (event) => {
  console.error('Unhandled promise rejection:', event.reason);
  event.preventDefault();
});

function initializeLiveInterview() {
  const startBtn = document.getElementById('startBtn');
  const stopBtn = document.getElementById('stopBtn');
  const status = document.getElementById('status');
  const liveTranscript = document.getElementById('liveTranscript');
  const liveTranscriptFinal = document.getElementById('liveTranscriptFinal');
  const questionSpan = document.getElementById('question');
  const answerSpan = document.getElementById('answer');
  // Removed language, questionSet, and customQuestion elements as they are no longer in the HTML
  // const languageSelect = document.getElementById('language');
  // const questionSet = document.getElementById('questionSet');
  // const customQuestion = document.getElementById('customQuestion');
  const feedback = document.getElementById('feedback');
  const spinner = document.getElementById('spinner');
  const waveform = document.getElementById('waveform');
  const rating = document.getElementById('rating');
  const historyList = document.getElementById('historyLog');
  const downloadBtn = document.getElementById('downloadBtn');
  const shareBtn = document.getElementById('shareBtn');
  const chatContainer = document.getElementById('chatContainer');

  let recognition;
  let isListening = false;
  let currentSession = null;
  let chatHistory = JSON.parse(localStorage.getItem('chatHistory')) || [];

  const questions = {
    tech: [
      'What is a closure in simple words in JavaScript?',
      'Tell me the difference between let and const in easy language.'
    ],
    hr: [
      'Why do you want to join our company?',
      'What salary do you expect from us?'
    ],
    behavioral: [
      'Can you tell me about a time when you faced a problem and solved it?',
      'How do you manage stress in your work?'
    ],
    // Temporary addition for BDA Role Interview
    bda: [
      'How will you make new clients happy and build a good relationship with them in a BDA job?',
      'Can you share a time when you made a good business plan that worked?',
      'How do you find and choose the best business chances?',
      'What steps will you take to make a partnership deal with someone?',
      'How do you check if your business development work is successful?'
    ]
  };

  // Popup Logic
  const popup = document.getElementById('interviewPopup');
  const launchBtn = document.getElementById('launchBtn');
  const resumeFile = document.getElementById('resumeFile');
  const jobRole = document.getElementById('jobRole');
  const companyName = document.getElementById('companyName');

  if (popup) popup.style.display = 'flex';

  if (launchBtn) {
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
      if (startBtn) startBtn.removeAttribute('disabled');
    });
  }

  function initializeSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      if (status) status.textContent = 'Speech Recognition API not supported in this browser.';
      if (startBtn) startBtn.setAttribute('disabled', 'true');
      return;
    }

    recognition = new SpeechRecognition();
    recognition.lang = 'en-US'; // Default language as languageSelect removed
    recognition.interimResults = true;
    recognition.continuous = true;

    recognition.onresult = async (event) => {
      let interimTranscript = '';
      let finalTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      if (liveTranscript) liveTranscript.textContent = interimTranscript || finalTranscript;

      if (finalTranscript && questionSpan && answerSpan && feedback) {
        // Without customQuestion and questionSet, use finalTranscript as question
        const selectedQuestion = finalTranscript;
        
        questionSpan.textContent = selectedQuestion;
        if (liveTranscript) liveTranscript.textContent = '';
        if (liveTranscriptFinal) liveTranscriptFinal.textContent = finalTranscript;
        showSpinner();

        try {
          let retries = 3;
          let success = false;
          let result;
          while (retries > 0 && !success) {
            try {
              result = await getAnswer(selectedQuestion);
              success = true;
            } catch (error) {
              retries--;
              if (retries === 0) throw error;
              console.warn(`Retry ${3 - retries}/3 failed: ${error.message}, waiting 1s...`);
              await new Promise(resolve => setTimeout(resolve, 1000));
            }
          }
          if (answerSpan) answerSpan.textContent = result.answer;
          renderRating();
          currentSession = { question: selectedQuestion, userAnswer: finalTranscript, aiAnswer: result.answer, feedback: result.feedback, timestamp: new Date().toISOString(), rating: null };
          await saveSession(selectedQuestion, finalTranscript, result.answer, result.feedback, currentSession.rating);
          displayFeedback(result.feedback);
          await updateHistory();
          addChatMessage('AI', result.answer, 'aiMessage');
        } catch (error) {
          console.error('Final API Error:', error);
          if (answerSpan) answerSpan.textContent = 'Error fetching answer: ' + error.message;
          if (feedback) feedback.textContent = 'Failed to generate answer. Check your connection or try again.';
        } finally {
          hideSpinner();
        }
      }
    };

    recognition.onerror = (event) => {
      if (status) status.textContent = `Speech recognition error: ${event.error}. Please try again or check browser permissions.`;
      stopListening();
    };

    recognition.onend = () => {
      if (isListening && recognition) {
        try {
          recognition.start();
        } catch (error) {
          if (status) status.textContent = 'Error restarting speech recognition. Please try again.';
          console.error('Recognition restart error:', error);
          stopListening();
        }
      }
    };
  }

  async function getAnswer(question) {
    try {
      let companyInfo = '';
      if (window.companyName) {
        companyInfo = `This is a mock response for ${window.companyName}. It is a tech company focusing on innovative solutions.`;
      }

      const conversationHistory = [
        {
          role: 'system',
          content: `You are a job candidate answering interview questions. Give simple, friendly, and natural answers like an Indian English speaker. Focus on the role of ${window.jobRole || 'a job role'} and use the candidate's resume: ${window.resumeText || 'No resume provided'}. If available, use company details: ${companyInfo || 'No company details available'}.`
        },
        { role: 'user', content: question }
      ];
      console.log('Sending to API:', { question, conversationHistory }); // Added for debugging
      const response = await fetch('http://localhost:3000/api/getAnswer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, conversationHistory })
      });
      if (!response.ok) throw new Error(`Failed to fetch answer: ${response.statusText}`);
      const data = await response.json();
      return {
        answer: data.answer,
        feedback: { clarity: 'N/A', structure: 'N/A', relevance: 'N/A', tips: [] }
      };
    } catch (error) {
      console.error('API Error in getAnswer:', error);
      throw error;
    }
  }

  function showSpinner() {
    if (spinner) spinner.style.display = 'block';
  }

  function hideSpinner() {
    if (spinner) spinner.style.display = 'none';
  }

  function showWaveform() {
    if (waveform) waveform.style.display = 'block';
  }

  function hideWaveform() {
    if (waveform) waveform.style.display = 'none';
  }

  function renderRating() {
    if (rating) {
      const stars = rating.querySelectorAll('span');
      if (stars.length === 0) {
        rating.innerHTML = 'Rate: ' + [1, 2, 3, 4, 5].map(n => `<span class="star" data-value="${n}">★</span>`).join('');
        stars.forEach(star => {
          star.addEventListener('click', () => {
            const value = parseInt(star.getAttribute('data-value'));
            stars.forEach(s => s.classList.toggle('filled', s.dataset.value <= value));
            if (currentSession) currentSession.rating = value;
          });
        });
      }
    }
  }

  async function saveSession(question, userAnswer, aiAnswer, feedbackData, rating = null) {
    if (!window.supabase) {
      console.error('Supabase not initialized, cannot save session');
      if (feedback) feedback.textContent = 'Error: Supabase not initialized';
      return;
    }
    try {
      const { data: { session } } = await window.supabase.auth.getSession();
      if (!session) {
        console.error('No active session, cannot save');
        if (feedback) feedback.textContent = 'Please log in to save sessions';
        return;
      }
      const userId = session.user.id;
      const sessionData = {
        user_id: userId,
        question,
        user_answer: userAnswer,
        ai_answer: aiAnswer,
        feedback: JSON.stringify(feedbackData),
        rating,
        created_at: new Date().toISOString()
      };
      const { error } = await window.supabase.from('sessions').insert([sessionData]);
      if (error) {
        console.error('Error saving session:', error.message);
        if (feedback) feedback.textContent = 'Error saving session: ' + error.message;
      } else {
        console.log('Session saved successfully');
      }
    } catch (error) {
      console.error('Error saving session:', error);
      if (feedback) feedback.textContent = 'Error saving session: ' + error.message;
    }
  }

  async function updateHistory() {
    if (!window.supabase || !historyList) return;
    try {
      const { data: { session } } = await window.supabase.auth.getSession();
      if (!session) {
        console.error('No active session, cannot fetch history');
        return;
      }
      const userId = session.user.id;
      const { data, error } = await window.supabase
        .from('sessions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error) {
        console.error('Error fetching history:', error.message);
        return;
      }
      historyList.innerHTML = '<li><strong>Question</strong> | <strong>Your Answer</strong> | <strong>AI Answer</strong> | <strong>Timestamp</strong></li>';
      data.forEach(session => {
        const li = document.createElement('li');
        li.innerHTML = `
          <strong>Question:</strong> ${session.question}<br>
          <strong>Your Answer:</strong> ${session.user_answer}<br>
          <strong>AI Answer:</strong> ${session.ai_answer}<br>
          <strong>Timestamp:</strong> ${new Date(session.created_at).toLocaleString()}
        `;
        historyList.appendChild(li);
      });
    } catch (error) {
      console.error('Error updating history:', error);
    }
  }

  function displayFeedback(feedbackData) {
    if (feedback) {
      feedback.innerHTML = `
        <strong>Feedback:</strong><br>
        <strong>Clarity:</strong> ${feedbackData.clarity || 'N/A'}<br>
        <strong>Structure:</strong> ${feedbackData.structure || 'N/A'}<br>
        <strong>Relevance:</strong> ${feedbackData.relevance || 'N/A'}<br>
        <strong>Improvement Tips:</strong><br>
        ${feedbackData.tips?.length ? feedbackData.tips.map(tip => `- ${tip}`).join('<br>') : 'No specific tips.'}
      `;
    }
  }

  function downloadSession() {
    if (currentSession && downloadBtn) {
      const sessionText = `
        Question: ${currentSession.question}
        Your Answer: ${currentSession.userAnswer}
        AI Answer: ${currentSession.aiAnswer}
        Feedback:
        - Clarity: ${currentSession.feedback.clarity || 'N/A'}
        - Structure: ${currentSession.feedback.structure || 'N/A'}
        - Relevance: ${currentSession.feedback.relevance || 'N/A'}
        - Improvement Tips: ${currentSession.feedback.tips?.join(', ') || 'None'}
        Rating: ${currentSession.rating || 'Not rated'}
        Timestamp: ${currentSession.timestamp}
      `;
      const blob = new Blob([sessionText], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `interview-session-${currentSession.timestamp.replace(/[:.]/g, '-')}.txt`;
      a.click();
      URL.revokeObjectURL(url);
    }
  }

  async function shareSession() {
    if (currentSession && shareBtn && navigator.share) {
      const shareData = {
        title: 'Interview Session',
        text: `
          Question: ${currentSession.question}
          Your Answer: ${currentSession.userAnswer}
          AI Answer: ${currentSession.aiAnswer}
        `,
        url: window.location.href
      };
      try {
        await navigator.share(shareData);
      } catch (error) {
        console.error('Error sharing session:', error);
        if (feedback) feedback.textContent = 'Sharing is not supported on this device/browser.';
      }
    }
  }

  function addChatMessage(sender, text, className) {
    if (chatContainer) {
      const message = document.createElement('div');
      message.className = `chatMessage ${className}`;
      message.innerHTML = `<strong>${sender}:</strong> ${text.replace(/\n/g, '<br>')}<br><small>${new Date().toLocaleTimeString()}</small>`;
      chatContainer.appendChild(message);
      chatContainer.scrollTop = chatContainer.scrollHeight;
      chatHistory.push({ sender, text, timestamp: new Date().toISOString() });
      localStorage.setItem('chatHistory', JSON.stringify(chatHistory));
    }
  }

  // Event listeners with null checks and error handling
  if (startBtn) {
    startBtn.addEventListener('click', () => {
      if (recognition && !isListening) {
        try {
          recognition.start();
          isListening = true;
          if (status) status.textContent = 'Listening...';
          showWaveform();
          if (questionSpan) questionSpan.textContent = '';
          if (liveTranscriptFinal) liveTranscriptFinal.textContent = '';
          if (answerSpan) answerSpan.textContent = '';
          if (liveTranscript) liveTranscript.textContent = '';
          if (feedback) feedback.textContent = '';
          startBtn.setAttribute('disabled', 'true');
          if (stopBtn) stopBtn.removeAttribute('disabled');
          addChatMessage('System', 'Started listening', 'systemMessage');
        } catch (error) {
          if (status) status.textContent = 'Error starting speech recognition. Please try again.';
          console.error('Start Button Error:', error);
        }
      }
    });
  }

  if (stopBtn) {
    stopBtn.addEventListener('click', () => {
      stopListening();
    });
  }

  function stopListening() {
    if (recognition) {
      try {
        recognition.stop();
        isListening = false;
        if (status) status.textContent = 'Stopped listening';
        hideWaveform();
        if (startBtn) startBtn.removeAttribute('disabled');
        if (stopBtn) stopBtn.setAttribute('disabled', 'true');
        addChatMessage('System', 'Stopped listening', 'systemMessage');
      } catch (error) {
        if (status) status.textContent = 'Error stopping speech recognition. Please try again.';
        console.error('Stop Button Error:', error);
      }
    }
  }

  // Removed event listeners for languageSelect and questionSet as elements are removed
  /*
  if (languageSelect) {
    languageSelect.addEventListener('change', () => {
      if (recognition) recognition.lang = languageSelect.value;
      if (isListening && recognition) {
        try {
          recognition.stop();
          recognition.start();
          addChatMessage('System', `Language changed to ${languageSelect.value}`, 'systemMessage');
        } catch (error) {
          if (status) status.textContent = 'Error switching language. Please try again.';
          console.error('Language Change Error:', error);
        }
      }
    });
  }

  if (questionSet) {
    questionSet.addEventListener('change', () => {
      if (customQuestion) customQuestion.disabled = questionSet.value !== '';
    });
  }
  */

  if (downloadBtn) {
    downloadBtn.addEventListener('click', downloadSession);
  }

  if (shareBtn) {
    shareBtn.addEventListener('click', shareSession);
  }

  // Wait for Supabase to be ready before initializing
  const checkSupabase = setInterval(() => {
    if (window.supabase && typeof window.supabase.auth.getSession === 'function') {
      clearInterval(checkSupabase);
      initializeSpeechRecognition();
      if (historyList) updateHistory();
      addChatMessage('System', 'Interview Copilot initialized', 'systemMessage');
    }
  }, 200);

  setTimeout(() => {
    clearInterval(checkSupabase);
    console.warn('Supabase initialization timed out, proceeding without history or Supabase-dependent features');
    initializeSpeechRecognition();
    addChatMessage('System', 'Supabase timed out, running without history', 'systemMessage');
  }, 10000);
}

// Initialize on DOM load
document.addEventListener('DOMContentLoaded', initializeLiveInterview);