import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);
const io = new Server(server);

let rooms = {};

// Quiz questions
const quizQuestions = [
  {
    question: "What is the capital of France?",
    options: ["Paris", "London", "Berlin", "Madrid"],
    correct: 0,
  },
  {
    question: "Which planet is known as the Red Planet?",
    options: ["Earth", "Mars", "Jupiter", "Venus"],
    correct: 1,
  },
  {
    question: "What is the largest mammal in the world?",
    options: ["Elephant", "Blue Whale", "Giraffe", "Hippopotamus"],
    correct: 1,
  },
  {
    question: "Which element has the chemical symbol 'O'?",
    options: ["Gold", "Oxygen", "Osmium", "Oganesson"],
    correct: 1,
  },
  {
    question: "Who painted the Mona Lisa?",
    options: [
      "Vincent van Gogh",
      "Pablo Picasso",
      "Leonardo da Vinci",
      "Michelangelo",
    ],
    correct: 2,
  },
];

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  socket.on("createRoom", (playerName, callback) => {
    const roomId = Math.random().toString(36).substring(2, 7).toUpperCase();
    rooms[roomId] = {
      players: {},
      scores: {},
      questions: [...quizQuestions],
      currentQuestion: 0,
    };

    rooms[roomId].players[socket.id] = { id: socket.id, name: playerName };
    rooms[roomId].scores[socket.id] = { score: 0, name: playerName };

    socket.join(roomId);
    callback(roomId);

    console.log(`Room ${roomId} created by ${playerName}`);
    io.to(roomId).emit("playerJoined", rooms[roomId].players);
  });

  socket.on("joinRoom", (roomId, playerName, callback) => {
    if (rooms[roomId]) {
      rooms[roomId].players[socket.id] = { id: socket.id, name: playerName };
      rooms[roomId].scores[socket.id] = { score: 0, name: playerName };

      socket.join(roomId);
      callback(true);

      console.log(`${playerName} joined room ${roomId}`);
      io.to(roomId).emit("playerJoined", rooms[roomId].players);
    } else {
      callback(false);
    }
  });

  socket.on("startGame", (roomId) => {
    if (rooms[roomId] && Object.keys(rooms[roomId].players).length > 0) {
      console.log(`Game starting in room ${roomId}`);
      rooms[roomId].currentQuestion = 0;
      sendQuestion(roomId, 0);
    }
  });

  socket.on("answer", ({ roomId, isCorrect }) => {
    if (rooms[roomId] && rooms[roomId].scores[socket.id]) {
      if (isCorrect) {
        rooms[roomId].scores[socket.id].score += 10;
        console.log(
          `Correct answer by ${
            rooms[roomId].scores[socket.id].name
          } in room ${roomId}`
        );
      }
    }
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);

    // Remove player from all rooms
    for (const roomId in rooms) {
      if (rooms[roomId].players[socket.id]) {
        delete rooms[roomId].players[socket.id];
        io.to(roomId).emit("playerJoined", rooms[roomId].players);

        // If room is empty, delete it after a delay
        if (Object.keys(rooms[roomId].players).length === 0) {
          setTimeout(() => {
            if (
              rooms[roomId] &&
              Object.keys(rooms[roomId].players).length === 0
            ) {
              delete rooms[roomId];
              console.log(`Room ${roomId} deleted due to being empty`);
            }
          }, 300000); // 5 minutes
        }
      }
    }
  });

  function sendQuestion(roomId, questionIndex) {
    const room = rooms[roomId];
    if (room && room.questions[questionIndex]) {
      io.to(roomId).emit("question", room.questions[questionIndex]);

      // Set timeout for next question
      setTimeout(() => {
        if (questionIndex + 1 < room.questions.length) {
          sendQuestion(roomId, questionIndex + 1);
        } else {
          // Game over
          io.to(roomId).emit("gameOver", room.scores);
          console.log(`Game over in room ${roomId}`);
        }
      }, 15000); // 15 seconds per question
    }
  }
});

// Serve static files
app.use(express.static(__dirname));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

server.listen(3000, () => {
  console.log("✅ Server running at http://localhost:3000");
});
