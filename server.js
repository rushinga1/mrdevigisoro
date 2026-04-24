const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const { createGame, makeMove, checkWin, applyCapture, applyPass, applyRetreat } = require('./gameLogic');
const { getAiMove, getAiCaptureDecision, getAiRetreatDecision } = require('./aiLogic');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Simple in-memory storage for rooms and players
const rooms = {};

io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('joinRoom', ({ username, roomId }) => {
        socket.join(roomId);

        if (!rooms[roomId]) {
            rooms[roomId] = {
                players: [],
                game: null
            };
        }

        const room = rooms[roomId];

        // Only allow up to 2 players
        if (room.players.length >= 2 && !room.players.find(p => p.id === socket.id)) {
            socket.emit('error', 'Room is full');
            return;
        }

        if (!room.players.find(p => p.id === socket.id)) {
            room.players.push({
                id: socket.id,
                username: username,
                playerIndex: room.players.length // 0 for P1, 1 for P2
            });
        }

        io.to(roomId).emit('roomUpdate', {
            players: room.players,
            roomId
        });

        // Start game if 2 players
        if (room.players.length === 2 && !room.game) {
            room.game = createGame(room.players[0].id, room.players[1].id);
            io.to(roomId).emit('gameStart', room.game);
        } else if (room.game) {
            // Re-emit game state to the joining player
            socket.emit('gameState', room.game);
        }
    });

    socket.on('autoJoin', ({ username }) => {
        const joinedRoomId = 'GUEST_' + Math.random().toString(36).substring(2, 8).toUpperCase();
        rooms[joinedRoomId] = {
            players: [],
            game: null,
            isVsAI: true
        };

        socket.join(joinedRoomId);
        const room = rooms[joinedRoomId];

        room.players.push({
            id: socket.id,
            username: username,
            playerIndex: 0 // P1
        });

        // Add AI Player
        room.players.push({
            id: 'AI_BOT',
            username: 'AI Bot',
            playerIndex: 1 // P2
        });

        io.to(joinedRoomId).emit('roomUpdate', {
            players: room.players,
            roomId: joinedRoomId
        });

        // Start game immediately
        room.game = createGame(room.players[0].id, room.players[1].id);
        io.to(joinedRoomId).emit('gameStart', room.game);
    });

    function checkAndTriggerAI(roomId) {
        const room = rooms[roomId];
        if (!room || !room.isVsAI || !room.game) return;

        let aiNeedsToAct = false;
        // Only act if game is not over
        if (checkWin(room.game) === null) {
            if (!room.game.pendingCapture && !room.game.pendingRetreat && room.game.turn === 1) aiNeedsToAct = true;
            if (room.game.pendingCapture && room.game.turn === 1) aiNeedsToAct = true;
            if (room.game.pendingRetreat && room.game.turn === 0) aiNeedsToAct = true; 
        }

        if (aiNeedsToAct) {
            setTimeout(() => {
                if (!rooms[roomId] || !rooms[roomId].game) return;
                const g = rooms[roomId].game;
                
                if (g.pendingCapture) {
                    const capture = getAiCaptureDecision();
                    if (capture) applyCapture(g);
                    else applyPass(g);
                } else if (g.pendingRetreat) {
                    const retreatPit = getAiRetreatDecision(g);
                    applyRetreat(g, retreatPit);
                } else {
                    const movePit = getAiMove(g);
                    if (movePit !== -1) makeMove(g, movePit, 1);
                }

                const winner = checkWin(g);
                if (winner !== null) {
                    io.to(roomId).emit('gameOver', { winner: rooms[roomId].players[winner].username, game: g });
                } else {
                    if (g.pendingCapture) io.to(roomId).emit('pendingCapture', g);
                    else if (g.pendingRetreat) io.to(roomId).emit('pendingRetreat', g);
                    else io.to(roomId).emit('gameState', g);
                    
                    checkAndTriggerAI(roomId); // Check if AI gets another action
                }
            }, 1200);
        }
    }

    socket.on('makeMove', ({ roomId, pitIndex }) => {
        const room = rooms[roomId];
        if (!room || !room.game) return;
        
        const playerIndex = room.players.findIndex(p => p.id === socket.id);
        if (playerIndex !== room.game.turn) {
            socket.emit('error', 'Not your turn');
            return;
        }

        const result = makeMove(room.game, pitIndex, playerIndex);
        if (result.error) {
            socket.emit('error', result.error);
            return;
        }

        // If the move resulted in a choice for capture, tell the clients
        if (room.game.pendingCapture) {
            io.to(roomId).emit('pendingCapture', room.game);
        } else if (room.game.pendingRetreat) {
            io.to(roomId).emit('pendingRetreat', room.game);
        } else {
            // Check for win
            const winner = checkWin(room.game);
            if (winner !== null) {
                io.to(roomId).emit('gameOver', { winner: room.players[winner].username, game: room.game });
            } else {
                io.to(roomId).emit('gameState', room.game);
                checkAndTriggerAI(roomId);
            }
        }
    });

    socket.on('resolveCapture', ({ roomId, capture }) => {
        const room = rooms[roomId];
        if (!room || !room.game || !room.game.pendingCapture) return;

        const playerIndex = room.players.findIndex(p => p.id === socket.id);
        if (playerIndex !== room.game.turn) return;

        if (capture) {
            applyCapture(room.game);
            const winner = checkWin(room.game);
            if (winner !== null) {
                io.to(roomId).emit('gameOver', { winner: room.players[winner].username, game: room.game });
            } else {
                io.to(roomId).emit('gameState', room.game);
                checkAndTriggerAI(roomId);
            }
        } else {
            applyPass(room.game);
            io.to(roomId).emit('pendingRetreat', room.game);
            checkAndTriggerAI(roomId);
        }
    });

    socket.on('resolveRetreat', ({ roomId, frontPitIndex }) => {
        const room = rooms[roomId];
        if (!room || !room.game || !room.game.pendingRetreat) return;

        const playerIndex = room.players.findIndex(p => p.id === socket.id);
        // It's the opponent's choice to retreat
        if (playerIndex === room.game.turn) return; 

        applyRetreat(room.game, frontPitIndex);
        
        const winner = checkWin(room.game);
        if (winner !== null) {
            io.to(roomId).emit('gameOver', { winner: room.players[winner].username, game: room.game });
        } else {
            io.to(roomId).emit('gameState', room.game);
            checkAndTriggerAI(roomId);
        }
    });

    socket.on('disconnect', () => {
        for (const roomId in rooms) {
            const room = rooms[roomId];
            const playerIdx = room.players.findIndex(p => p.id === socket.id);
            if (playerIdx !== -1) {
                if (room.isVsAI) {
                    delete rooms[roomId];
                } else {
                    io.to(roomId).emit('error', 'Opponent disconnected');
                }
            }
        }
    });
});

const PORT = process.env.PORT || 3005;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
