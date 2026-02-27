const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { Chess } = require('chess.js');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

// Game rooms storage
const games = new Map();

function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

io.on('connection', (socket) => {
  console.log(`Player connected: ${socket.id}`);

  socket.on('create-game', (settings, callback) => {
    let code;
    do { code = generateCode(); } while (games.has(code));

    const game = {
      code,
      chess: new Chess(),
      players: { white: socket.id, black: null },
      timerDuration: (settings && settings.timer) || 600,
      timers: {
        white: (settings && settings.timer) || 600,
        black: (settings && settings.timer) || 600
      },
      timerInterval: null,
      activeTimer: null,
      moveHistory: [],
      takebackRequest: null,
      started: false,
      gameOver: false
    };

    games.set(code, game);
    socket.join(code);
    socket.gameCode = code;
    socket.color = 'white';

    callback({ success: true, code, color: 'white' });
    console.log(`Game created: ${code} by ${socket.id}`);
  });

  socket.on('join-game', (code, callback) => {
    code = code.toUpperCase().trim();
    const game = games.get(code);

    if (!game) {
      callback({ success: false, error: 'Game not found! Check the code and try again.' });
      return;
    }
    if (game.players.black) {
      callback({ success: false, error: 'Game is already full!' });
      return;
    }

    game.players.black = socket.id;
    game.started = true;
    socket.join(code);
    socket.gameCode = code;
    socket.color = 'black';

    callback({ success: true, code, color: 'black' });

    // Notify white player that opponent joined
    io.to(game.players.white).emit('opponent-joined');

    // Start the game
    io.to(code).emit('game-start', {
      fen: game.chess.fen(),
      timers: game.timers,
      turn: game.chess.turn() === 'w' ? 'white' : 'black'
    });

    // Start white's timer
    startTimer(game, 'white');
    console.log(`Player ${socket.id} joined game ${code}`);
  });

  socket.on('move', (moveData, callback) => {
    const game = games.get(socket.gameCode);
    if (!game || game.gameOver) return;

    const turn = game.chess.turn() === 'w' ? 'white' : 'black';
    if (socket.color !== turn) {
      callback({ success: false, error: 'Not your turn!' });
      return;
    }

    const move = game.chess.move({
      from: moveData.from,
      to: moveData.to,
      promotion: moveData.promotion || 'q'
    });

    if (!move) {
      callback({ success: false, error: 'Illegal move!' });
      return;
    }

    // Save move for takeback
    game.moveHistory.push({
      move,
      fen: game.chess.fen(),
      timers: { ...game.timers }
    });

    // Clear any pending takeback request
    game.takebackRequest = null;

    // Switch timer
    const nextTurn = game.chess.turn() === 'w' ? 'white' : 'black';
    stopTimer(game);
    if (!game.chess.isGameOver()) {
      startTimer(game, nextTurn);
    }

    callback({ success: true, move });

    // Broadcast move to opponent
    socket.to(socket.gameCode).emit('opponent-move', {
      move,
      fen: game.chess.fen(),
      timers: game.timers
    });

    // Check game over
    if (game.chess.isGameOver()) {
      handleGameOver(game);
    }
  });

  socket.on('takeback-request', () => {
    const game = games.get(socket.gameCode);
    if (!game || game.gameOver || game.moveHistory.length === 0) return;

    game.takebackRequest = socket.color;
    const opponentId = socket.color === 'white' ? game.players.black : game.players.white;
    io.to(opponentId).emit('takeback-requested', { by: socket.color });
  });

  socket.on('takeback-response', (accepted) => {
    const game = games.get(socket.gameCode);
    if (!game || game.gameOver || !game.takebackRequest) return;

    if (accepted && game.moveHistory.length > 0) {
      // Undo the last move
      game.chess.undo();
      game.moveHistory.pop();

      // Reset timers to before the move
      stopTimer(game);
      const turn = game.chess.turn() === 'w' ? 'white' : 'black';
      startTimer(game, turn);

      io.to(socket.gameCode).emit('takeback-accepted', {
        fen: game.chess.fen(),
        timers: game.timers,
        turn
      });
    } else {
      const requesterId = game.takebackRequest === 'white' ? game.players.white : game.players.black;
      io.to(requesterId).emit('takeback-denied');
    }

    game.takebackRequest = null;
  });

  socket.on('resign', () => {
    const game = games.get(socket.gameCode);
    if (!game || game.gameOver) return;

    game.gameOver = true;
    stopTimer(game);

    const winner = socket.color === 'white' ? 'black' : 'white';
    io.to(socket.gameCode).emit('game-over', {
      result: 'resignation',
      winner
    });
  });

  socket.on('draw-offer', () => {
    const game = games.get(socket.gameCode);
    if (!game || game.gameOver) return;

    const opponentId = socket.color === 'white' ? game.players.black : game.players.white;
    io.to(opponentId).emit('draw-offered', { by: socket.color });
  });

  socket.on('draw-response', (accepted) => {
    const game = games.get(socket.gameCode);
    if (!game || game.gameOver) return;

    if (accepted) {
      game.gameOver = true;
      stopTimer(game);
      io.to(socket.gameCode).emit('game-over', { result: 'draw', winner: null });
    } else {
      const opponentId = socket.color === 'white' ? game.players.black : game.players.white;
      io.to(opponentId).emit('draw-declined');
    }
  });

  socket.on('disconnect', () => {
    const game = games.get(socket.gameCode);
    if (game && !game.gameOver) {
      socket.to(socket.gameCode).emit('opponent-disconnected');
      // Give 30 seconds to reconnect, then forfeit
      setTimeout(() => {
        const g = games.get(socket.gameCode);
        if (g && !g.gameOver) {
          const disconnectedColor = socket.color;
          const isStillDisconnected = disconnectedColor === 'white'
            ? g.players.white === socket.id
            : g.players.black === socket.id;
          if (isStillDisconnected) {
            g.gameOver = true;
            stopTimer(g);
            const winner = disconnectedColor === 'white' ? 'black' : 'white';
            io.to(socket.gameCode).emit('game-over', {
              result: 'disconnection',
              winner
            });
          }
        }
      }, 30000);
    }
    console.log(`Player disconnected: ${socket.id}`);
  });
});

function startTimer(game, color) {
  game.activeTimer = color;
  game.timerInterval = setInterval(() => {
    game.timers[color] -= 1;
    io.to(game.code).emit('timer-update', {
      timers: game.timers,
      activeTimer: color
    });

    if (game.timers[color] <= 0) {
      game.timers[color] = 0;
      game.gameOver = true;
      stopTimer(game);
      const winner = color === 'white' ? 'black' : 'white';
      io.to(game.code).emit('game-over', {
        result: 'timeout',
        winner
      });
    }
  }, 1000);
}

function stopTimer(game) {
  if (game.timerInterval) {
    clearInterval(game.timerInterval);
    game.timerInterval = null;
  }
  game.activeTimer = null;
}

function handleGameOver(game) {
  game.gameOver = true;
  stopTimer(game);

  let result, winner;
  if (game.chess.isCheckmate()) {
    result = 'checkmate';
    winner = game.chess.turn() === 'w' ? 'black' : 'white';
  } else if (game.chess.isStalemate()) {
    result = 'stalemate';
    winner = null;
  } else if (game.chess.isDraw()) {
    result = 'draw';
    winner = null;
  }

  io.to(game.code).emit('game-over', { result, winner });
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`⚡ Wizard Chess server running on http://localhost:${PORT}`);
});
