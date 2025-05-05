function addChatMessage(sender, text, className) {
  const chatContainer = document.getElementById('chatContainer');
  if (chatContainer) {
    const message = document.createElement('div');
    message.className = `chatMessage ${className}`;
    message.innerHTML = `<strong>${sender}:</strong> ${text.replace(/\n/g, '<br>')}<br><small>${new Date().toLocaleTimeString()}</small>`;
    chatContainer.appendChild(message);
    chatContainer.scrollTop = chatContainer.scrollHeight;
    let chatHistory = JSON.parse(localStorage.getItem('chatHistory')) || [];
    chatHistory.push({ sender, text, timestamp: new Date().toISOString() });
    localStorage.setItem('chatHistory', JSON.stringify(chatHistory));
  }
}

// Add event delegation for quick links buttons to enable navigation
document.addEventListener('DOMContentLoaded', () => {
  document.body.addEventListener('click', (event) => {
    const target = event.target;
    if (target.classList.contains('link-btn') && target.dataset.href) {
      window.location.href = target.dataset.href;
    }
  });
});

const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const status = document.getElementById('status');
const liveTranscript = document.getElementById('liveTranscript');
const questionSpan = document.getElementById('question');
const answerSpan = document.getElementById('answer');
const languageSelect = document.getElementById('language');
const questionSet = document.getElementById('questionSet');
const customQuestion = document.getElementById('customQuestion');
const feedback = document.getElementById('feedback');

let recognition;
let isListening = false;

const questions = {
  tech: [
    'What is a closure in simple words in JavaScript?', // Simplified
    'Tell me the difference between let and const in easy language.' // Simplified
  ],
  hr: [
    'Why do you want to join our company?', // Simplified
    'What salary do you expect from us?' // Simplified
  ],
  behavioral: [
    'Can you tell me about a time when you faced a problem and solved it?', // Simplified
    'How do you manage stress in your work?' // Simplified
  ],
  // Temporary addition for BDA Role Interview in simple Indian English
  bda: [
    'How will you make new clients happy and build a good relationship with them in a BDA job?',
    'Can you share a time when you made a good business plan that worked?',
    'How do you find and choose the best business chances?',
    'What steps will you take to make a partnership deal with someone?',
    'How do you check if your business development work is successful?'
  ]
};

function initializeSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    status.textContent = 'Speech Recognition API not supported in this browser.';
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = languageSelect ? languageSelect.value : 'en-US';
  recognition.interimResults = true;
  recognition.continuous = true;

recognition.onresult = async event => {
    let interimTranscript = '';
    let finalTranscript = '';

    // Query liveTranscript element inside handler to ensure it exists
    const liveTranscript = document.getElementById('liveTranscript');

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        finalTranscript += transcript;
      } else {
        interimTranscript += transcript;
      }
    }

    // if (liveTranscript) {
    //   liveTranscript.textContent = interimTranscript || finalTranscript;
    // } else {
    //   console.log('liveTranscript element not found');
    // }

    if (finalTranscript) {
      const selectedQuestion = (customQuestion ? customQuestion.value : '') ||
        (questionSet && questionSet.value ? questions[questionSet.value][Math.floor(Math.random() * questions[questionSet.value].length)] : finalTranscript);

      // Append question message dynamically
      if (window.appendMessage) {
        window.appendMessage(selectedQuestion, 'question');
      }

      // Clear liveTranscript after appending question to avoid setting textContent on null later
      // if (liveTranscript) {
      //   liveTranscript.textContent = '';
      // } else {
      //   console.log('liveTranscript element not found');
      // }

      try {
        // Removed showSpinner call as spinner is removed

        const { answer, feedback: feedbackData } = await getAnswer(selectedQuestion);

        // Append answer message dynamically with validation
        if (window.appendMessage) {
          if (answer) {
            window.appendMessage(answer, 'answer');
          } else {
            window.appendMessage('No answer received.', 'answer');
          }
        }

        renderRating();
        saveSession(selectedQuestion, answer, feedbackData);
        displayFeedback(feedbackData);
      } catch (error) {
        if (window.appendMessage) {
          // Do not append error message to chat to avoid confusion
          // window.appendMessage('Error fetching answer.', 'answer');
        }
        if (feedback) {
          feedback.textContent = 'Failed to generate answer.';
        }
      } finally {
        // Removed hideSpinner call as spinner is removed
      }
    }
  };

  recognition.onerror = event => {
    status.textContent = `Error occurred: ${event.error}`;
    stopListening();
  };

  recognition.onend = () => {
    if (isListening) recognition.start();
  };

  // Move start and stop button event listeners here to ensure recognition is initialized
  if (startBtn) {
    startBtn.addEventListener('click', () => {
      if (recognition && !isListening) {
        try {
          recognition.start();
          isListening = true;
          if (status) status.textContent = 'Listening...';
          showWaveform();
          if (questionSpan) questionSpan.textContent = '';
          if (liveTranscript) liveTranscript.textContent = '';
          if (answerSpan) answerSpan.textContent = '';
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
}

async function getAnswer(question) {
  try {
    // Simulate fetching company details if available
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
    const response = await fetch('http://localhost:3000/api/getAnswer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, conversationHistory })
    });
    if (!response.ok) {
      const errorText = await response.text();
      // Added error handling for Payload Too Large
      if (response.status === 413 || errorText.includes('Payload Too Large')) {
        throw new Error('Payload Too Large: Resume data is too large. Please upload a smaller file or reduce the content.');
      }
      throw new Error(`Failed to fetch answer: ${response.statusText}`);
    }
    const data = await response.json();
    return {
      answer: data.answer,
      feedback: { clarity: 'N/A', structure: 'N/A', relevance: 'N/A', tips: [] }
    };
  } catch (error) {
    console.error('API Error in getAnswer:', error);
    // Added specific message for Payload Too Large in the thrown error
    if (error.message.includes('Payload Too Large')) {
      throw new Error('Payload Too Large: Resume data is too large. Please upload a smaller file or reduce the content.');
    }
    throw error; // Re-throw other errors unchanged
  }
}

function displayFeedback(feedbackData) {
  feedback.innerHTML = `
    <strong>Feedback:</strong><br>
    <strong>Clarity:</strong> ${feedbackData.clarity}<br>
    <strong>Structure:</strong> ${feedbackData.structure}<br>
    <strong>Relevance:</strong> ${feedbackData.relevance}<br>
    <strong>Improvement Tips:</strong><br>
    ${feedbackData.tips.length ? feedbackData.tips.map(tip => `- ${tip}`).join('<br>') : 'No specific tips.'}
  `;
}

/* Removed duplicate start and stop button event listeners outside initializeSpeechRecognition
startBtn.addEventListener('click', () => {
  recognition.start();
  isListening = true;
  status.textContent = 'Listening...';
  showWaveform();
  questionSpan.textContent = '';
  answerSpan.textContent = '';
  liveTranscript.textContent = '';
  feedback.textContent = '';
  startBtn.setAttribute('disabled', 'true');
  stopBtn.removeAttribute('disabled');
});

stopBtn.addEventListener('click', () => {
  stopListening();
});
*/

function stopListening() {
  recognition.stop();
  isListening = false;
  status.textContent = 'Stopped listening';
  hideWaveform();
  startBtn.removeAttribute('disabled');
  stopBtn.setAttribute('disabled', 'true');
}

if (languageSelect) {
  languageSelect.addEventListener('change', () => {
    recognition.lang = languageSelect.value;
    if (isListening) {
      recognition.stop();
      recognition.start();
    }
  });
}

if (questionSet) {
  questionSet.addEventListener('change', () => {
    customQuestion.disabled = questionSet.value !== '';
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const downloadBtn = document.getElementById('downloadBtn');
  const shareBtn = document.getElementById('shareBtn');

  if (downloadBtn) {
    downloadBtn.addEventListener('click', downloadSession);
  }

  if (shareBtn) {
    shareBtn.addEventListener('click', shareSession);
  }
});

// Popup Integration
document.addEventListener('DOMContentLoaded', () => {
  const popup = document.getElementById('interviewPopup');
  const launchBtn = document.getElementById('launchBtn');
  const resumeFile = document.getElementById('resumeFile');
  const jobRole = document.getElementById('jobRole');
  const companyName = document.getElementById('companyName');

  // Show popup on page load
  if (popup) popup.style.display = 'flex';

  launchBtn.addEventListener('click', () => {
    // Store the input values
    window.jobRole = jobRole.value || '';
    window.companyName = companyName.value || '';

    // Handle resume file
    if (resumeFile.files.length > 0) {
      const file = resumeFile.files[0];
      if (file.type === 'application/pdf') {
        // Use pdf.js to extract text from PDF
        const fileReader = new FileReader();
        fileReader.onload = function() {
          const typedarray = new Uint8Array(this.result);
          pdfjsLib.getDocument(typedarray).promise.then(pdf => {
            let maxPages = pdf.numPages;
            let countPromises = [];
            for (let j = 1; j <= maxPages; j++) {
              countPromises.push(pdf.getPage(j).then(page => {
                return page.getTextContent().then(textContent => {
                  return textContent.items.map(item => item.str).join(' ');
                });
              }));
            }
            Promise.all(countPromises).then(pagesText => {
              window.resumeText = pagesText.join(' ');
              // Close popup and enable Start button after text extraction
              if (popup) popup.style.display = 'none';
              startBtn.removeAttribute('disabled');
            });
          });
        };
        fileReader.readAsArrayBuffer(file);
      } else {
        const reader = new FileReader();
        reader.onload = (e) => {
          window.resumeText = e.target.result;
          // Close popup and enable Start button after text read
          if (popup) popup.style.display = 'none';
          startBtn.removeAttribute('disabled');
        };
        reader.readAsText(file);
      }
    } else {
      window.resumeText = '';
      // Close popup and enable Start button if no file
      if (popup) popup.style.display = 'none';
      startBtn.removeAttribute('disabled');
    }
  });
});

initializeSpeechRecognition();
updateHistory();