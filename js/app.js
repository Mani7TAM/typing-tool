(function () {
  "use strict";

  // === DOM Elements ===
  const paragraphDisplay = document.getElementById("paragraph-display");
  const inputBox = document.getElementById("input-box");
  const timerEl = document.getElementById("timer");
  const btnStart = document.getElementById("btn-start");
  const btnRestart = document.getElementById("btn-restart");
  const btnTryAgain = document.getElementById("btn-try-again");
  const timerButtons = document.querySelectorAll(".btn-timer");
  const resultsPanel = document.getElementById("results-panel");
  const liveStats = document.getElementById("live-stats");

  // Live stat elements
  const liveWpm = document.getElementById("live-wpm");
  const liveAccuracy = document.getElementById("live-accuracy");
  const liveMistakes = document.getElementById("live-mistakes");

  // Result elements
  const resultWpm = document.getElementById("result-wpm");
  const resultAccuracy = document.getElementById("result-accuracy");
  const resultMistakes = document.getElementById("result-mistakes");
  const resultChars = document.getElementById("result-chars");
  const resultCorrect = document.getElementById("result-correct");
  const resultTime = document.getElementById("result-time");

  // === State ===
  let selectedTime = 300; // seconds (default 5 min)
  let timeRemaining = 300;
  let timerInterval = null;
  let testActive = false;
  let testStarted = false;
  let currentParagraph = "";
  let totalMistakes = 0;
  let startTime = null;

  // Track mistakes per character position to avoid counting the same position twice
  let mistakePositions = new Set();

  // === Initialize ===
  function init() {
    updateTimerDisplay();
    bindEvents();
  }

  // === Event Binding ===
  function bindEvents() {
    btnStart.addEventListener("click", startTest);
    btnRestart.addEventListener("click", restartTest);
    btnTryAgain.addEventListener("click", restartTest);

    timerButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (testActive) return;
        timerButtons.forEach(function (b) { b.classList.remove("active"); });
        btn.classList.add("active");
        selectedTime = parseInt(btn.dataset.time, 10);
        timeRemaining = selectedTime;
        updateTimerDisplay();
      });
    });

    inputBox.addEventListener("input", handleInput);

    // Prevent paste
    inputBox.addEventListener("paste", function (e) {
      e.preventDefault();
    });
  }

  // === Paragraph Selection ===
  function getRandomParagraph() {
    var index = Math.floor(Math.random() * PARAGRAPHS.length);
    return PARAGRAPHS[index];
  }

  // === Render Paragraph with Character Spans ===
  function renderParagraph(text) {
    paragraphDisplay.innerHTML = "";
    for (var i = 0; i < text.length; i++) {
      var span = document.createElement("span");
      span.className = "char untyped";
      span.textContent = text[i];
      if (i === 0) {
        span.classList.add("current");
        span.classList.remove("untyped");
      }
      paragraphDisplay.appendChild(span);
    }
  }

  // === Start Test ===
  function startTest() {
    currentParagraph = getRandomParagraph();
    renderParagraph(currentParagraph);

    inputBox.value = "";
    inputBox.disabled = false;
    inputBox.focus();

    testActive = true;
    testStarted = false;
    totalMistakes = 0;
    mistakePositions = new Set();
    startTime = null;
    timeRemaining = selectedTime;

    updateTimerDisplay();
    updateLiveStats(0, 100, 0);

    btnStart.disabled = true;
    btnRestart.disabled = false;
    resultsPanel.classList.add("hidden");

    // Disable timer buttons during test
    timerButtons.forEach(function (b) { b.disabled = true; });
  }

  // === Restart Test ===
  function restartTest() {
    stopTimer();
    testActive = false;
    testStarted = false;
    inputBox.value = "";
    inputBox.disabled = true;

    btnStart.disabled = false;
    btnRestart.disabled = true;
    resultsPanel.classList.add("hidden");

    paragraphDisplay.innerHTML = "<p>Click <strong>Start Test</strong> to begin...</p>";

    timeRemaining = selectedTime;
    updateTimerDisplay();
    updateLiveStats(0, 100, 0);

    timerButtons.forEach(function (b) { b.disabled = false; });
  }

  // === Handle Input ===
  function handleInput() {
    if (!testActive) return;

    // Start timer on first keystroke
    if (!testStarted) {
      testStarted = true;
      startTime = Date.now();
      startTimer();
    }

    var typed = inputBox.value;
    var chars = paragraphDisplay.querySelectorAll(".char");

    // Update character highlighting
    for (var i = 0; i < chars.length; i++) {
      chars[i].classList.remove("current", "correct", "incorrect", "untyped");

      if (i < typed.length) {
        if (typed[i] === currentParagraph[i]) {
          chars[i].classList.add("correct");
        } else {
          chars[i].classList.add("incorrect");
          // Count unique mistake positions
          if (!mistakePositions.has(i)) {
            mistakePositions.add(i);
            totalMistakes++;
          }
        }
      } else if (i === typed.length) {
        chars[i].classList.add("current");
      } else {
        chars[i].classList.add("untyped");
      }
    }

    // Auto-scroll paragraph display to keep current character visible
    if (typed.length < chars.length) {
      var currentChar = chars[typed.length];
      var container = paragraphDisplay;
      var charTop = currentChar.offsetTop;
      var charHeight = currentChar.offsetHeight;
      var containerScroll = container.scrollTop;
      var containerHeight = container.clientHeight;

      if (charTop + charHeight > containerScroll + containerHeight - 20) {
        container.scrollTop = charTop - containerHeight / 2;
      }
    }

    // Calculate live stats
    var elapsedMin = (Date.now() - startTime) / 60000;
    var correctChars = 0;
    for (var j = 0; j < typed.length; j++) {
      if (typed[j] === currentParagraph[j]) correctChars++;
    }

    var wpm = elapsedMin > 0 ? Math.round((correctChars / 5) / elapsedMin) : 0;
    var accuracy = typed.length > 0 ? Math.round((correctChars / typed.length) * 100) : 100;

    updateLiveStats(wpm, accuracy, totalMistakes);

    // Check if paragraph is completed
    if (typed.length >= currentParagraph.length) {
      endTest();
    }
  }

  // === Timer ===
  function startTimer() {
    timerInterval = setInterval(function () {
      timeRemaining--;
      updateTimerDisplay();

      if (timeRemaining <= 0) {
        endTest();
      }
    }, 1000);
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function updateTimerDisplay() {
    var min = Math.floor(timeRemaining / 60);
    var sec = timeRemaining % 60;
    timerEl.textContent =
      (min < 10 ? "0" : "") + min + ":" + (sec < 10 ? "0" : "") + sec;

    // Change color when time is low
    if (testActive && timeRemaining <= 30) {
      timerEl.style.color = "#ff6b6b";
    } else {
      timerEl.style.color = "";
    }
  }

  // === Live Stats ===
  function updateLiveStats(wpm, accuracy, mistakes) {
    liveWpm.textContent = wpm;
    liveAccuracy.textContent = accuracy;
    liveMistakes.textContent = mistakes;
  }

  // === End Test ===
  function endTest() {
    stopTimer();
    testActive = false;
    inputBox.disabled = true;

    var typed = inputBox.value;
    var elapsedSeconds = startTime ? (Date.now() - startTime) / 1000 : 0;
    var elapsedMin = elapsedSeconds / 60;

    var correctChars = 0;
    var totalTyped = Math.min(typed.length, currentParagraph.length);
    for (var i = 0; i < totalTyped; i++) {
      if (typed[i] === currentParagraph[i]) correctChars++;
    }

    var wpm = elapsedMin > 0 ? Math.round((correctChars / 5) / elapsedMin) : 0;
    var accuracy = totalTyped > 0 ? Math.round((correctChars / totalTyped) * 100) : 0;

    // Format elapsed time
    var timeStr;
    if (elapsedSeconds >= 60) {
      var m = Math.floor(elapsedSeconds / 60);
      var s = Math.round(elapsedSeconds % 60);
      timeStr = m + "m " + s + "s";
    } else {
      timeStr = Math.round(elapsedSeconds) + "s";
    }

    // Show results
    resultWpm.textContent = wpm;
    resultAccuracy.textContent = accuracy + "%";
    resultMistakes.textContent = totalMistakes;
    resultChars.textContent = totalTyped;
    resultCorrect.textContent = correctChars;
    resultTime.textContent = timeStr;

    resultsPanel.classList.remove("hidden");
    btnStart.disabled = true;

    timerButtons.forEach(function (b) { b.disabled = true; });

    // Scroll results into view
    resultsPanel.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  // === Start ===
  init();
})();
