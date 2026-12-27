const GAME_DURATION_MS = 60000;
const GAME_DURATION_SECONDS = 60;
const WARNING_THRESHOLD_MS = 10000;

const PASSAGES = [
  "Morning light spills over the quiet street as people open their doors and step outside for fresh air. A small bakery on the corner fills the block with the warm smell of fresh bread and roasted coffee. Two friends walk past the park, talking about their plans for the weekend while a brown dog chases a yellow ball across the wet grass. Buses roll by with a soft hum, and shop owners sweep the front steps before unlocking their glass doors. Even on a busy Monday, the early hours feel calm, bright, and full of simple promise.",
  "Learning a new skill takes patience, steady practice, and a willingness to make small mistakes along the way. At first, every step feels slow because your hands and mind are still building new habits. After a few short sessions, patterns start to click and tasks that once felt tricky become smooth and natural. You do not need hours of study each day to see real progress. Ten focused minutes every afternoon can carry you further than one long session once a month. Stay curious, keep your pace steady, and celebrate each small win.",
  "Packing for a weekend trip is much easier when you make a short list the night before you leave. Start with the basics like clean clothes, sturdy shoes, a toothbrush, and a phone charger. Check the weather forecast so you know whether to bring a light jacket or an umbrella. Leave a little extra room in your bag for snacks, a water bottle, and a good book to read on the train. When everything is zipped up by the door, you can wake up calm, grab your keys, and head out on time.",
  "A home garden does not need a huge yard to bring fresh colour and tasty food to your table. A few clay pots on a sunny balcony can hold sweet basil, crisp lettuce, and bright red cherry tomatoes. Water the soil early in the morning before the midday sun grows too strong, and check the leaves now and then for dry spots. Watching tiny green shoots push up through dark soil is a quiet joy. Soon enough, you can snip fresh herbs right outside your kitchen window for a simple evening meal.",
  "Rainy afternoons are made for slowing down and turning a quiet room into a cozy retreat. Brew a hot cup of tea, pull a soft blanket over your shoulders, and listen to the steady tapping of drops against the window glass. This is the best time to clear off a cluttered desk, write a letter to an old friend, or finish the last chapter of a novel. Without the rush to run errands outside, the hours stretch out gently. By the time the clouds break and the sky turns orange, you feel rested and ready.",
  "Good teamwork starts with clear listening and simple, honest words that everyone in the room can follow. When people share their ideas early, small problems get spotted before they turn into big delays. Each person brings a different strength, whether that means organizing tasks, checking details, or keeping spirits high when a deadline gets close. Asking a quick question is always better than guessing in silence. When a project wraps up cleanly, the best reward is knowing that everyone helped carry the load and learned something useful together."
];

const hud = document.getElementById("hud");
const timerDisplay = document.getElementById("timer-display");
const wpmDisplay = document.getElementById("wpm-display");
const accuracyDisplay = document.getElementById("accuracy-display");
const progressBar = document.getElementById("progress-bar");
const passageBox = document.getElementById("passage-box");
const passageTextEl = document.getElementById("passage-text");
const typingInput = document.getElementById("typing-input");
const focusPrompt = document.getElementById("focus-prompt");
const restartBtn = document.getElementById("restart-btn");
const redFlash = document.getElementById("red-flash");
const timesUpOverlay = document.getElementById("times-up-overlay");
const finalWpmEl = document.getElementById("final-wpm");
const finalAccuracyEl = document.getElementById("final-accuracy");
const modalRestartBtn = document.getElementById("modal-restart-btn");

let currentPassageIndex = -1;
let currentPassage = "";
let charSpans = [];

let timerId = null;
let rafId = null;
let startTime = null;
let isRunning = false;
let isFinished = false;
let audioCtx = null;

let previousValue = "";
let completedPassagesCorrectChars = 0;
let totalTypedChars = 0;
let correctKeystrokes = 0;

function pickRandomPassageIndex() {
  if (PASSAGES.length <= 1) {
    return 0;
  }
  let nextIndex = Math.floor(Math.random() * PASSAGES.length);
  while (nextIndex === currentPassageIndex) {
    nextIndex = Math.floor(Math.random() * PASSAGES.length);
  }
  return nextIndex;
}

function renderPassage(text) {
  currentPassage = text;
  passageTextEl.innerHTML = "";
  charSpans = [];

  const fragment = document.createDocumentFragment();
  for (let i = 0; i < text.length; i++) {
    const span = document.createElement("span");
    span.className = "char";
    span.textContent = text[i];
    fragment.appendChild(span);
    charSpans.push(span);
  }
  passageTextEl.appendChild(fragment);
  updatePassageHighlight(0);
}

function getCurrentPassageCorrectChars(typedValue) {
  const limit = Math.min(typedValue.length, currentPassage.length);
  let count = 0;
  for (let i = 0; i < limit; i++) {
    if (typedValue[i] === currentPassage[i]) {
      count++;
    }
  }
  return count;
}

function scrollCurrentCharIntoView() {
  const currentIndex = typingInput.value.length;
  if (currentIndex < charSpans.length) {
    charSpans[currentIndex].scrollIntoView({ block: "center", inline: "nearest" });
  }
}

function updatePassageHighlight(typedLength, typedValue = "") {
  for (let i = 0; i < charSpans.length; i++) {
    const span = charSpans[i];
    span.className = "char";
    if (i < typedLength) {
      if (typedValue[i] === currentPassage[i]) {
        span.classList.add("correct");
      } else {
        span.classList.add("wrong");
      }
    } else if (i === typedLength) {
      span.classList.add("current");
    }
  }

  scrollCurrentCharIntoView();
}

function getCurrentlyCorrectTotal() {
  return completedPassagesCorrectChars + getCurrentPassageCorrectChars(typingInput.value);
}

function getAccuracyPercent() {
  if (totalTypedChars === 0) {
    return 0;
  }
  return Math.round((correctKeystrokes / totalTypedChars) * 100);
}

function calculateWpm(correctChars, elapsedMs) {
  if (elapsedMs <= 0) {
    return 0;
  }
  const minutesElapsed = elapsedMs / 60000;
  return (correctChars / 5) / minutesElapsed;
}

function ensureAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    return;
  }
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
}

function playEndBeep() {
  if (!audioCtx) {
    return;
  }
  try {
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    const now = audioCtx.currentTime;
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(520, now);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    oscillator.connect(gain);
    gain.connect(audioCtx.destination);

    oscillator.start(now);
    oscillator.stop(now + 0.24);
  } catch (err) {
    // Ignore audio errors if blocked by browser policy
  }
}

function updateStatsDisplay(remainingMs, wpmValue) {
  const secondsLeft = Math.max(0, Math.ceil(remainingMs / 1000));
  timerDisplay.textContent = `${secondsLeft}s`;
  wpmDisplay.textContent = `${Math.round(wpmValue)}`;
  accuracyDisplay.textContent = `${getAccuracyPercent()}%`;

  const percent = Math.max(0, Math.min(100, (remainingMs / GAME_DURATION_MS) * 100));
  progressBar.style.width = `${percent}%`;

  if (isRunning && remainingMs <= WARNING_THRESHOLD_MS) {
    hud.classList.add("warning");
  } else if (!isFinished) {
    hud.classList.remove("warning");
  }
}

function tickTimer() {
  if (!isRunning || startTime === null) {
    return;
  }
  const elapsedMs = Date.now() - startTime;
  const remainingMs = Math.max(0, GAME_DURATION_MS - elapsedMs);

  if (remainingMs <= 0) {
    endGame();
    return;
  }

  const wpm = calculateWpm(getCurrentlyCorrectTotal(), elapsedMs);
  updateStatsDisplay(remainingMs, wpm);
}

function startTimer() {
  startTime = Date.now();
  isRunning = true;

  const frameLoop = () => {
    if (!isRunning) {
      return;
    }
    tickTimer();
    if (isRunning) {
      rafId = requestAnimationFrame(frameLoop);
    }
  };
  rafId = requestAnimationFrame(frameLoop);
  timerId = setInterval(tickTimer, 200);
}

function endGame() {
  if (isFinished) {
    return;
  }

  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }

  isRunning = false;
  isFinished = true;
  typingInput.disabled = true;
  typingInput.blur();
  focusPrompt.hidden = true;
  passageBox.classList.remove("active");
  hud.classList.add("warning");

  const finalCorrectChars = getCurrentlyCorrectTotal();
  const finalWpm = calculateWpm(finalCorrectChars, GAME_DURATION_SECONDS * 1000);
  const roundedWpm = Math.round(finalWpm);
  const finalAccuracy = getAccuracyPercent();

  updateStatsDisplay(0, roundedWpm);

  redFlash.classList.remove("active");
  void redFlash.offsetWidth;
  redFlash.classList.add("active");

  finalWpmEl.textContent = `${roundedWpm}`;
  finalAccuracyEl.textContent = `${finalAccuracy}%`;
  timesUpOverlay.hidden = false;

  playEndBeep();
  saveScore("typing", Math.min(100, roundedWpm), `${roundedWpm} WPM`);
}

function loadNextPassage() {
  currentPassageIndex = pickRandomPassageIndex();
  renderPassage(PASSAGES[currentPassageIndex]);
  passageBox.scrollTop = 0;
}

function focusTypingInput() {
  if (isFinished) {
    return;
  }
  try {
    typingInput.focus({ preventScroll: true });
  } catch (err) {
    typingInput.focus();
  }
}

function restartGame() {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }

  startTime = null;
  isRunning = false;
  isFinished = false;

  previousValue = "";
  completedPassagesCorrectChars = 0;
  totalTypedChars = 0;
  correctKeystrokes = 0;

  typingInput.disabled = false;
  typingInput.value = "";
  hud.classList.remove("warning");
  redFlash.classList.remove("active");
  timesUpOverlay.hidden = true;

  loadNextPassage();
  updateStatsDisplay(GAME_DURATION_MS, 0);
  focusTypingInput();
}

typingInput.addEventListener("paste", (event) => {
  event.preventDefault();
});

typingInput.addEventListener("input", (event) => {
  if (isFinished) {
    return;
  }

  ensureAudioContext();

  if (event.inputType === "insertFromPaste") {
    typingInput.value = previousValue;
    return;
  }

  const currentValue = typingInput.value;

  if (!isRunning && currentValue.length > 0) {
    startTimer();
  }

  if (currentValue.length > previousValue.length) {
    for (let i = previousValue.length; i < currentValue.length; i++) {
      if (i < currentPassage.length) {
        totalTypedChars++;
        if (currentValue[i] === currentPassage[i]) {
          correctKeystrokes++;
        }
      }
    }
  }

  if (currentValue.length >= currentPassage.length) {
    completedPassagesCorrectChars += getCurrentPassageCorrectChars(currentValue);
    typingInput.value = "";
    previousValue = "";
    loadNextPassage();
  } else {
    previousValue = currentValue;
    updatePassageHighlight(currentValue.length, currentValue);
  }

  if (isRunning && startTime !== null) {
    const elapsedMs = Date.now() - startTime;
    const remainingMs = Math.max(0, GAME_DURATION_MS - elapsedMs);
    if (remainingMs <= 0) {
      endGame();
      return;
    }
    const wpm = calculateWpm(getCurrentlyCorrectTotal(), elapsedMs);
    updateStatsDisplay(remainingMs, wpm);
  }
});

passageBox.addEventListener("click", focusTypingInput);
focusPrompt.addEventListener("click", focusTypingInput);

typingInput.addEventListener("focus", () => {
  focusPrompt.hidden = true;
  passageBox.classList.add("active");
});

typingInput.addEventListener("blur", () => {
  passageBox.classList.remove("active");
  if (!isFinished) {
    focusPrompt.hidden = false;
  }
});

if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", () => {
    if (document.activeElement === typingInput) {
      scrollCurrentCharIntoView();
    }
  });
}

restartBtn.addEventListener("click", restartGame);
modalRestartBtn.addEventListener("click", restartGame);

// Initialize first round on load
loadNextPassage();
updateStatsDisplay(GAME_DURATION_MS, 0);
focusTypingInput();
if (document.activeElement !== typingInput) {
  focusPrompt.hidden = false;
}
