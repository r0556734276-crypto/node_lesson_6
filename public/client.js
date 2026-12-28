const socket = io();

const myNicknameEl = document.getElementById("my-nickname");
const myScoreEl = document.getElementById("my-score");

const joinScreen = document.getElementById("join-screen");
const lobbyScreen = document.getElementById("lobby-screen");
const gameScreen = document.getElementById("game-screen");
const finishScreen = document.getElementById("finish-screen");

const nicknameInput = document.getElementById("nickname-input");
const joinBtn = document.getElementById("join-btn");
const startBtn = document.getElementById("start-btn");
const bankSizeEl = document.getElementById("bank-size");
const playersList = document.getElementById("players-list");

const questionCounterEl = document.getElementById("question-counter");
const timerEl = document.getElementById("timer");
const questionTextEl = document.getElementById("question-text");
const answersListEl = document.getElementById("answers-list");
const answerInput = document.getElementById("answer-input");
const submitBtn = document.getElementById("submit-btn");
const statusBox = document.getElementById("status-box");

const finishInfoEl = document.getElementById("finish-info");
const winnerBoxEl = document.getElementById("winner-box");
const summaryListEl = document.getElementById("summary-list");
const restartBtn = document.getElementById("restart-btn");

let hasJoined = false;
let countdownInterval = null;

function showScreen(screen) {
  joinScreen.classList.add("hidden");
  lobbyScreen.classList.add("hidden");
  gameScreen.classList.add("hidden");
  finishScreen.classList.add("hidden");
  screen.classList.remove("hidden");
}

function showStatus(msg, type) {
  statusBox.textContent = msg;
  statusBox.className = `status-box ${type}`;
}

function hideStatus() {
  statusBox.className = "status-box hidden";
  statusBox.textContent = "";
}

function renderPlayers(players) {
  playersList.innerHTML = "";
  players.forEach((p) => {
    const li = document.createElement("li");
    li.innerHTML = `<span>${p.nickname}</span><strong>${p.correctCount} נכונות</strong>`;
    playersList.appendChild(li);

    if (p.id === socket.id) {
      myScoreEl.textContent = p.correctCount;
    }
  });
}

function submitNickname() {
  const nick = nicknameInput.value.trim();
  if (!nick) {
    alert("נא להזין כינוי.");
    return;
  }
  socket.emit("joinGame", nick);
}

joinBtn.addEventListener("click", submitNickname);
nicknameInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") submitNickname();
});

startBtn.addEventListener("click", () => {
  socket.emit("startQuiz");
});

restartBtn.addEventListener("click", () => {
  socket.emit("restartQuiz");
});

socket.on("joinedSuccess", (data) => {
  hasJoined = true;
  myNicknameEl.textContent = data.nickname;
  myScoreEl.textContent = "0";
  if (bankSizeEl && data.totalQuestions) {
    bankSizeEl.textContent = data.totalQuestions;
  }
  renderPlayers(data.players);

  if (data.status === "lobby") {
    showScreen(lobbyScreen);
  } else if (data.status === "finished") {
    showScreen(finishScreen);
  }
});

socket.on("playersUpdated", (data) => {
  if (!hasJoined) return;
  renderPlayers(data.players);
});

socket.on("gameStarted", (data) => {
  if (!hasJoined) return;
  myScoreEl.textContent = "0";
  renderPlayers(data.players);
  hideStatus();
  showScreen(gameScreen);
});

socket.on("newQuestion", (data) => {
  if (!hasJoined) return;
  hideStatus();
  questionCounterEl.textContent = `${data.questionNumber} / ${data.totalQuestions}`;
  questionTextEl.textContent = data.question;
  answersListEl.innerHTML = "";

  data.answers.forEach((ans, idx) => {
    const li = document.createElement("li");
    li.textContent = ans;
    li.addEventListener("click", () => {
      if (!answerInput.disabled) {
        answerInput.value = idx + 1;
      }
    });
    answersListEl.appendChild(li);
  });

  answerInput.value = "";
  answerInput.disabled = false;
  submitBtn.disabled = false;
  answerInput.focus();

  clearInterval(countdownInterval);
  let timeLeft = data.timeLimit;
  timerEl.textContent = timeLeft;
  countdownInterval = setInterval(() => {
    timeLeft -= 1;
    if (timeLeft >= 0) {
      timerEl.textContent = timeLeft;
    } else {
      clearInterval(countdownInterval);
    }
  }, 1000);
});

function sendAnswer() {
  const val = Number(answerInput.value);
  if (!val || val < 1 || val > 4) {
    showStatus("נא להזין מספר תשובה בין 1 ל-4.", "status-info");
    return;
  }
  socket.emit("submitAnswer", val);
}

submitBtn.addEventListener("click", sendAnswer);
answerInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") sendAnswer();
});

socket.on("wrongAnswer", (data) => {
  showStatus(data.message, "status-lose");
  answerInput.value = "";
  answerInput.focus();
});

socket.on("winnerAnnounced", (data) => {
  clearInterval(countdownInterval);
  answerInput.disabled = true;
  submitBtn.disabled = true;

  renderPlayers(data.players);
  const mine = data.players.find((p) => p.id === socket.id);
  if (mine) myScoreEl.textContent = mine.correctCount;

  const isMe = data.winnerId === socket.id;
  showStatus(
    isMe
      ? `ענית נכון ראשון! (${data.winnerNickname}) — תשובה ${data.correctAnswer}: ${data.correctText}`
      : `${data.winnerNickname} ענה נכון ראשון! — תשובה ${data.correctAnswer}: ${data.correctText}`,
    isMe ? "status-win" : "status-info"
  );
});

socket.on("timeUp", (data) => {
  clearInterval(countdownInterval);
  answerInput.disabled = true;
  submitBtn.disabled = true;
  showStatus(`נגמר הזמן! התשובה הנכונה: ${data.correctAnswer} (${data.correctText})`, "status-lose");
});

socket.on("gameFinished", (data) => {
  if (!hasJoined) return;
  clearInterval(countdownInterval);
  finishInfoEl.textContent = `סה"כ שאלות תנ"ך בסבב: ${data.totalQuestions}`;

  if (data.winners.length === 0) {
    winnerBoxEl.textContent = "אין מנצח — אף אחד לא ענה תשובה נכונה.";
  } else if (data.winners.length === 1) {
    const w = data.winners[0];
    winnerBoxEl.textContent = `המנצח: ${w.nickname} (${w.correctCount} תשובות נכונות)`;
  } else {
    const names = data.winners.map((w) => w.nickname).join(", ");
    winnerBoxEl.textContent = `תיקו בניצחון! המנצחים: ${names} (${data.maxCorrect} תשובות נכונות)`;
  }

  summaryListEl.innerHTML = "";
  data.players.forEach((p) => {
    const li = document.createElement("li");
    li.innerHTML = `<span>${p.nickname}</span><strong>${p.correctCount} תשובות נכונות</strong>`;
    summaryListEl.appendChild(li);
  });

  showScreen(finishScreen);
});
