import express from "express";
import http from "http";
import { Server } from "socket.io";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, "public")));

// מאגר שאלות תנ"ך 
const BIBLE_QUESTIONS = [
  { id: 1, question: "מי היה המלך הראשון של עם ישראל?", answers: ["דוד", "שאול", "שלמה", "ירבעם"], correct: 2 },
  { id: 2, question: "כמה ימים ירד גשם במבול בתקופת נח?", answers: ["40 יום", "7 ימים", "120 יום", "150 יום"], correct: 1 },
  { id: 3, question: "באיזה הר ניתנה התורה לעם ישראל?", answers: ["הר הכרמל", "הר המוריה", "הר סיני", "הר נבו"], correct: 3 },
  { id: 4, question: "כמה שבטים היו בעם ישראל?", answers: ["10", "11", "12", "13"], correct: 3 },
  { id: 5, question: "מי בנה את בית המקדש הראשון בירושלים?", answers: ["דוד המלך", "שלמה המלך", "משה רבנו", "יהושע בן נון"], correct: 2 },
  { id: 6, question: "איזה נביא בלע דג גדול?", answers: ["אליהו", "ישעיהו", "ירמיהו", "יונה"], correct: 4 },
  { id: 7, question: "כמה מכות הביא הקב\"ה על מצרים?", answers: ["7", "10", "12", "40"], correct: 2 },
  { id: 8, question: "מי הנהיג את עם ישראל בכניסה לארץ כנען אחרי משה?", answers: ["כלב בן יפונה", "אהרן הכהן", "יהושע בן נון", "גדעון"], correct: 3 },
  { id: 9, question: "מה היה שמו הקודם של אברהם אבינו?", answers: ["אברם", "אבימלך", "עבר", "תרח"], correct: 1 },
  { id: 10, question: "מול מי נלחם דוד הצעיר בעמק האלה?", answers: ["סיסרא", "גוליית", "עוג מלך הבשן", "אגג"], correct: 2 },
  { id: 11, question: "מי פתר את חלומות פרעה במצרים?", answers: ["דניאל", "יוסף", "משה", "אהרן"], correct: 2 },
  { id: 12, question: "איזה שופט היה ידוע בכוחו הפיזי הרב?", answers: ["גדעון", "יפתח", "שמשון", "אהוד"], correct: 3 },
  { id: 13, question: "מה שמו של הר הבית שבו עקד אברהם את יצחק?", answers: ["הר תבור", "הר המוריה", "הר זיתים", "הר גריזים"], correct: 2 },
  { id: 14, question: "מי הייתה אמו של שמואל הנביא?", answers: ["שרה", "רבקה", "חנה", "רחל"], correct: 3 },
  { id: 15, question: "כמה שנים הלכו בני ישראל במדבר?", answers: ["20", "30", "40", "50"], correct: 3 },
  { id: 16, question: "מי הושלך לגוב האריות וניצל?", answers: ["ירמיהו", "דניאל", "יחזקאל", "עמוס"], correct: 2 },
  { id: 17, question: "באיזה ספר בתנ\"ך מופיע סיפור מגילת אסתר?", answers: ["היא ספר בפני עצמו", "במלכים", "בדברי הימים", "בנחמיה"], correct: 1 },
  { id: 18, question: "מי ביקש מן ה' 'לב שומע' במקום עושר או כבוד?", answers: ["דוד", "שלמה", "חזקיהו", "יאשיהו"], correct: 2 },
  { id: 19, question: "איזה סימן נתן ה' לנח שלא יהיה עוד מבול?", answers: ["כוכב", "קשת בענן", "יונה עם עלה זית", "ענן אש"], correct: 2 },
  { id: 20, question: "מי מכר את הבכורה שלו תמורת נזיד עדשים?", answers: ["יצחק", "עשיו", "ראובן", "יהודה"], correct: 2 },
  { id: 21, question: "איזה נביא עלה השמיימה בסערה?", answers: ["אלישע", "אליהו", "מיכה", "חבקוק"], correct: 2 },
  { id: 22, question: "מי היה הכהן הגדול שגידל את שמואל במשכן בשילה?", answers: ["צדוק", "עלי", "אביתר", "פנחס"], correct: 2 },
  { id: 23, question: "כמה ספרים יש בתנ\"ך לפי המסורת היהודית?", answers: ["20", "22", "24", "36"], correct: 3 },
  { id: 24, question: "איזה מלך יהודה התפלל ונוסף לחייו 15 שנה?", answers: ["אסא", "יהושפט", "חזקיהו", "עוזיהו"], correct: 3 }
];

const QUESTION_TIME_MS = 20000;
const NEXT_QUESTION_DELAY_MS = 3000;

const gameState = {
  status: "lobby", // "lobby" | "playing" | "finished"
  deck: [],
  currentIndex: -1,
  currentQuestion: null,
  questionAnswered: false,
  questionTimer: null,
  nextQuestionTimer: null,
  players: {} // socketId -> { id, nickname, correctCount }
};

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getPlayersSummary() {
  return Object.values(gameState.players).map((p) => ({
    id: p.id,
    nickname: p.nickname,
    correctCount: p.correctCount
  }));
}

function clearAllTimers() {
  if (gameState.questionTimer) {
    clearTimeout(gameState.questionTimer);
    gameState.questionTimer = null;
  }
  if (gameState.nextQuestionTimer) {
    clearTimeout(gameState.nextQuestionTimer);
    gameState.nextQuestionTimer = null;
  }
}

function finishGame() {
  clearAllTimers();
  gameState.status = "finished";
  gameState.currentQuestion = null;

  const playersList = getPlayersSummary();
  let maxCorrect = 0;
  for (const p of playersList) {
    if (p.correctCount > maxCorrect) {
      maxCorrect = p.correctCount;
    }
  }

  const winners =
    maxCorrect > 0
      ? playersList.filter((p) => p.correctCount === maxCorrect)
      : [];

  io.emit("gameFinished", {
    totalQuestions: gameState.deck.length,
    maxCorrect,
    winners,
    players: playersList
  });
}

function sendNextQuestion() {
  clearAllTimers();

  gameState.currentIndex += 1;
  if (gameState.currentIndex >= gameState.deck.length) {
    finishGame();
    return;
  }

  const q = gameState.deck[gameState.currentIndex];
  gameState.currentQuestion = q;
  gameState.questionAnswered = false;

  io.emit("newQuestion", {
    questionNumber: gameState.currentIndex + 1,
    totalQuestions: gameState.deck.length,
    question: q.question,
    answers: q.answers,
    timeLimit: QUESTION_TIME_MS / 1000
  });

  gameState.questionTimer = setTimeout(() => {
    if (gameState.status !== "playing" || gameState.questionAnswered || !gameState.currentQuestion) {
      return;
    }

    const correctAnswer = gameState.currentQuestion.correct;
    const correctText = gameState.currentQuestion.answers[correctAnswer - 1];

    io.emit("timeUp", {
      correctAnswer,
      correctText
    });

    gameState.nextQuestionTimer = setTimeout(sendNextQuestion, NEXT_QUESTION_DELAY_MS);
  }, QUESTION_TIME_MS);
}

function startBibleQuiz() {
  clearAllTimers();
  gameState.deck = shuffleArray(BIBLE_QUESTIONS);
  gameState.currentIndex = -1;
  gameState.status = "playing";

  for (const socketId of Object.keys(gameState.players)) {
    gameState.players[socketId].correctCount = 0;
  }

  io.emit("gameStarted", {
    totalQuestions: gameState.deck.length,
    players: getPlayersSummary()
  });

  sendNextQuestion();
}

io.on("connection", (socket) => {
  socket.on("joinGame", (rawNickname) => {
    const nickname =
      String(rawNickname || "").trim().slice(0, 24) || `שחקן_${socket.id.slice(0, 4)}`;

    gameState.players[socket.id] = {
      id: socket.id,
      nickname,
      correctCount: 0
    };

    io.emit("playersUpdated", {
      players: getPlayersSummary()
    });

    socket.emit("joinedSuccess", {
      id: socket.id,
      nickname,
      status: gameState.status,
      totalQuestions: BIBLE_QUESTIONS.length,
      players: getPlayersSummary()
    });

    if (gameState.status === "playing" && gameState.currentQuestion && !gameState.questionAnswered) {
      socket.emit("newQuestion", {
        questionNumber: gameState.currentIndex + 1,
        totalQuestions: gameState.deck.length,
        question: gameState.currentQuestion.question,
        answers: gameState.currentQuestion.answers,
        timeLimit: QUESTION_TIME_MS / 1000
      });
    }
  });

  // כל שחקן בחדר יכול ללחוץ על "התחל חידון תנ"ך" (בלי תלות ב-hostSocketId)
  socket.on("startQuiz", () => {
    if (!gameState.players[socket.id]) return;
    if (gameState.status === "playing") return;
    startBibleQuiz();
  });

  socket.on("submitAnswer", (answerNumber) => {
    const player = gameState.players[socket.id];
    if (!player || gameState.status !== "playing" || !gameState.currentQuestion || gameState.questionAnswered) {
      return;
    }

    const parsed = Number(answerNumber);
    if (parsed === gameState.currentQuestion.correct) {
      gameState.questionAnswered = true;
      clearTimeout(gameState.questionTimer);
      player.correctCount += 1;

      io.emit("winnerAnnounced", {
        winnerId: socket.id,
        winnerNickname: player.nickname,
        correctAnswer: gameState.currentQuestion.correct,
        correctText: gameState.currentQuestion.answers[gameState.currentQuestion.correct - 1],
        players: getPlayersSummary()
      });

      gameState.nextQuestionTimer = setTimeout(sendNextQuestion, NEXT_QUESTION_DELAY_MS);
    } else {
      socket.emit("wrongAnswer", {
        message: "תשובה שגויה, נסה שוב!"
      });
    }
  });

  socket.on("restartQuiz", () => {
    if (!gameState.players[socket.id]) return;
    startBibleQuiz();
  });

  socket.on("disconnect", () => {
    delete gameState.players[socket.id];
    io.emit("playersUpdated", {
      players: getPlayersSummary()
    });

    if (Object.keys(gameState.players).length === 0) {
      clearAllTimers();
      gameState.status = "lobby";
      gameState.deck = [];
      gameState.currentIndex = -1;
      gameState.currentQuestion = null;
    }
  });
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`שרת חידון התנ"ך רץ בכתובת http://localhost:${PORT}`);
});
