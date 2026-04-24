const socket = io();

// DOM Elements
const landingScreen = document.getElementById('landingScreen');
const loginScreen = document.getElementById('loginScreen');
const lobbyScreen = document.getElementById('lobbyScreen');
const gameScreen = document.getElementById('gameScreen');

const landingGuestBtn = document.getElementById('landingGuestBtn');
const landingLoginBtn = document.getElementById('landingLoginBtn');
const backToLandingBtn = document.getElementById('backToLandingBtn');

const usernameInput = document.getElementById('usernameInput');
const loginBtn = document.getElementById('loginBtn');

const displayUsername = document.getElementById('displayUsername');
const createRoomBtn = document.getElementById('createRoomBtn');
const joinRoomInput = document.getElementById('joinRoomInput');
const joinRoomBtn = document.getElementById('joinRoomBtn');
const lobbyError = document.getElementById('lobbyError');
const lobbyAIBtn = document.getElementById('lobbyAIBtn');

const currentRoomCode = document.getElementById('currentRoomCode');
const turnIndicator = document.getElementById('turnIndicator');
const p1Name = document.getElementById('p1Name');
const p2Name = document.getElementById('p2Name');
const p1ScoreEl = document.getElementById('p1Score');
const p2ScoreEl = document.getElementById('p2Score');
const igisoroBoard = document.getElementById('igisoroBoard');

const decisionOverlay = document.getElementById('decisionOverlay');
const decisionTitle = document.getElementById('decisionTitle');
const decisionText = document.getElementById('decisionText');
const decisionButtons = document.getElementById('decisionButtons');

const gameOverOverlay = document.getElementById('gameOverOverlay');
const winnerText = document.getElementById('winnerText');
const leaveGameBtn = document.getElementById('leaveGameBtn');

const themeToggleBtn = document.getElementById('themeToggleBtn');
const toast = document.getElementById('toast');

// State
let myUsername = '';
let myRoomId = '';
let myPlayerIndex = -1; // 0 or 1
let currentGame = null;
let hintsLeft = 5;
let gameStartTime = null;
let timerInterval = null;

const gameTimerEl = document.getElementById('gameTimer');
const hintBtn = document.getElementById('hintBtn');
const hintCountEl = document.getElementById('hintCount');

// Theme Initialization
const savedTheme = localStorage.getItem('theme') || 'light';
if (savedTheme === 'dark') document.body.setAttribute('data-theme', 'dark');

themeToggleBtn.addEventListener('click', () => {
    if (document.body.getAttribute('data-theme') === 'dark') {
        document.body.removeAttribute('data-theme');
        localStorage.setItem('theme', 'light');
    } else {
        document.body.setAttribute('data-theme', 'dark');
        localStorage.setItem('theme', 'dark');
    }
});

// Utilities
function showScreen(screenEl) {
    [landingScreen, loginScreen, lobbyScreen, gameScreen].forEach(el => el.classList.remove('active'));
    screenEl.classList.add('active');
}

function showToast(message) {
    toast.textContent = message;
    toast.classList.add('show');
    toast.classList.remove('hidden');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

function generateRoomCode() {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
}

// Event Listeners
landingGuestBtn.addEventListener('click', () => {
    const randomNum = Math.floor(Math.random() * 9000) + 1000;
    myUsername = `Guest_${randomNum}`;
    displayUsername.textContent = myUsername;
    socket.emit('autoJoin', { username: myUsername });
});

landingLoginBtn.addEventListener('click', () => {
    showScreen(loginScreen);
});

backToLandingBtn.addEventListener('click', () => {
    showScreen(landingScreen);
});

loginBtn.addEventListener('click', () => {
    const val = usernameInput.value.trim();
    if (val.length > 0) {
        myUsername = val;
        displayUsername.textContent = myUsername;
        showScreen(lobbyScreen);
    }
});

createRoomBtn.addEventListener('click', () => {
    myRoomId = generateRoomCode();
    socket.emit('joinRoom', { username: myUsername, roomId: myRoomId });
});

joinRoomBtn.addEventListener('click', () => {
    const code = joinRoomInput.value.trim().toUpperCase();
    if (code.length > 0) {
        myRoomId = code;
        socket.emit('joinRoom', { username: myUsername, roomId: myRoomId });
    }
});

leaveGameBtn.addEventListener('click', () => {
    window.location.reload(); // Simple way to reset state for MVP
});

lobbyAIBtn.addEventListener('click', () => {
    socket.emit('autoJoin', { username: myUsername });
});

// Socket Events
socket.on('error', (msg) => {
    lobbyError.textContent = msg;
    showToast(msg);
});

socket.on('roomUpdate', ({ players, roomId }) => {
    currentRoomCode.textContent = roomId;
    myRoomId = roomId;
    
    const me = players.find(p => p.id === socket.id);
    if (me) myPlayerIndex = me.playerIndex;

    if (players.length >= 1) p1Name.textContent = players[0].username;
    if (players.length === 2) p2Name.textContent = players[1].username;
    
    showScreen(gameScreen);
});

socket.on('gameStart', (game) => {
    showToast("Game Started!");
    resetGameStats();
    handleGameUpdate(game);
});

socket.on('gameState', (game) => {
    decisionOverlay.classList.add('hidden');
    if (!gameStartTime && game.players.length === 2) startTimer();
    handleGameUpdate(game);
});

socket.on('pendingCapture', (game) => {
    handleGameUpdate(game, () => {
        if (game.turn === myPlayerIndex) {
            decisionTitle.textContent = "Capture Opportunity!";
            decisionText.textContent = "You landed in a pit that can capture opponent seeds. Do you want to capture them?";
            decisionButtons.innerHTML = `
                <button class="primary-btn" id="btnCapture">Capture</button>
                <button class="secondary-btn" id="btnPass">Pass</button>
            `;
            document.getElementById('btnCapture').addEventListener('click', () => {
                socket.emit('resolveCapture', { roomId: myRoomId, capture: true });
                decisionOverlay.classList.add('hidden');
            });
            document.getElementById('btnPass').addEventListener('click', () => {
                socket.emit('resolveCapture', { roomId: myRoomId, capture: false });
                decisionOverlay.classList.add('hidden');
            });
            decisionOverlay.classList.remove('hidden');
        } else {
            turnIndicator.textContent = "Waiting for opponent to choose Capture/Pass...";
            turnIndicator.classList.remove('my-turn');
        }
    });
});

socket.on('pendingRetreat', (game) => {
    handleGameUpdate(game, () => {
        const oppIndex = game.turn === 0 ? 1 : 0;
        
        if (myPlayerIndex === oppIndex) {
            decisionTitle.textContent = "Opponent Passed!";
            decisionText.textContent = "You can choose a pit from your front row to move to the back row (Retreat). Or you can stay.";
            decisionButtons.innerHTML = `
                <button class="primary-btn" id="btnStay">Stay (Don't Retreat)</button>
            `;
            document.getElementById('btnStay').addEventListener('click', () => {
                socket.emit('resolveRetreat', { roomId: myRoomId, frontPitIndex: -1 });
                decisionOverlay.classList.add('hidden');
            });
            
            const pits = document.querySelectorAll('.pit');
            const minPit = myPlayerIndex === 0 ? 16 : 8;
            const maxPit = myPlayerIndex === 0 ? 23 : 15;
            
            pits.forEach((pit, idx) => {
                if (idx >= minPit && idx <= maxPit && game.board[idx] > 0) {
                    pit.classList.add('interactive');
                    pit.classList.add('valid');
                    pit.onclick = (e) => {
                        e.stopPropagation();
                        socket.emit('resolveRetreat', { roomId: myRoomId, frontPitIndex: idx });
                        decisionOverlay.classList.add('hidden');
                    };
                }
            });

            decisionOverlay.classList.remove('hidden');
        } else {
            turnIndicator.textContent = "Waiting for opponent to Retreat...";
            turnIndicator.classList.remove('my-turn');
        }
    });
});

socket.on('gameOver', ({ winner, game }) => {
    stopTimer();
    handleGameUpdate(game, () => {
        winnerText.textContent = `${winner} wins the game!`;
        gameOverOverlay.classList.remove('hidden');
    });
});

// Stats Management
function resetGameStats() {
    hintsLeft = 5;
    hintCountEl.textContent = hintsLeft;
    hintBtn.disabled = false;
    stopTimer();
    gameTimerEl.textContent = "00:00";
    gameStartTime = null;
}

function startTimer() {
    if (timerInterval) return;
    gameStartTime = Date.now();
    timerInterval = setInterval(updateTimer, 1000);
}

function stopTimer() {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
}

function updateTimer() {
    if (!gameStartTime) return;
    const diff = Math.floor((Date.now() - gameStartTime) / 1000);
    const mins = Math.floor(diff / 60).toString().padStart(2, '0');
    const secs = (diff % 60).toString().padStart(2, '0');
    gameTimerEl.textContent = `${mins}:${secs}`;
}

hintBtn.addEventListener('click', () => {
    if (hintsLeft <= 0 || !currentGame || currentGame.turn !== myPlayerIndex) {
        if (currentGame && currentGame.turn !== myPlayerIndex) showToast("It's not your turn!");
        return;
    }

    const minPit = myPlayerIndex === 0 ? 16 : 0;
    const maxPit = myPlayerIndex === 0 ? 31 : 15;
    
    const validMoves = [];
    for (let i = minPit; i <= maxPit; i++) {
        if (currentGame.board[i] > 1) validMoves.push(i);
    }
    
    if (validMoves.length === 0) return;

    // Pick a random valid move as hint
    const bestMove = validMoves[Math.floor(Math.random() * validMoves.length)];
    const targetPit = igisoroBoard.children[bestMove];
    
    targetPit.classList.add('hint-highlight');
    hintsLeft--;
    hintCountEl.textContent = hintsLeft;
    if (hintsLeft === 0) hintBtn.disabled = true;
    
    setTimeout(() => {
        targetPit.classList.remove('hint-highlight');
    }, 2000);
});

// Render logic
let isAnimating = false;
const updateQueue = [];

function handleGameUpdate(game, callback) {
    updateQueue.push({ game, callback });
    processQueue();
}

function processQueue() {
    if (isAnimating || updateQueue.length === 0) return;
    
    isAnimating = true;
    const { game, callback } = updateQueue.shift();

    if (!currentGame || !game.actionLog || game.actionLog.length === 0) {
        renderGameFinal(game);
        if(callback) callback();
        isAnimating = false;
        processQueue();
        return;
    }

    igisoroBoard.classList.add('animating'); // block clicks
    turnIndicator.textContent = "Animating move...";
    turnIndicator.classList.remove('my-turn');
    
    let i = 0;
    const log = game.actionLog;

    function nextStep() {
        try {
            if (i >= log.length) {
                igisoroBoard.classList.remove('animating');
                renderGameFinal(game);
                if(callback) callback();
                isAnimating = false;
                processQueue();
                return;
            }

            const action = log[i];
            applyVisualAction(action);
            i++;
            setTimeout(nextStep, 300); // 300ms delay per step
        } catch (err) {
            console.error("Animation error, skipping to final state:", err);
            igisoroBoard.classList.remove('animating');
            renderGameFinal(game);
            if(callback) callback();
            isAnimating = false;
            processQueue();
        }
    }

    nextStep();
}

function applyVisualAction(action) {
    if (action.type === 'pickup') {
        if (!action.isVirtual) {
            updatePitVisual(action.pit, 0);
        }
    } else if (action.type === 'drop') {
        const currentSeeds = getPitVisualCount(action.pit);
        updatePitVisual(action.pit, currentSeeds + 1);
    } else if (action.type === 'capture') {
        action.pits.forEach(p => updatePitVisual(p, 0));
    } else if (action.type === 'retreat') {
        updatePitVisual(action.from, 0);
        const currentBack = getPitVisualCount(action.to);
        updatePitVisual(action.to, currentBack + action.amount);
    }
    
    updateScoresVisually();
}

function updateScoresVisually() {
    let p2Total = 0;
    for (let i = 0; i <= 15; i++) p2Total += getPitVisualCount(i);
    let p1Total = 0;
    for (let i = 16; i <= 31; i++) p1Total += getPitVisualCount(i);
    
    if (p1ScoreEl) p1ScoreEl.textContent = p1Total;
    if (p2ScoreEl) p2ScoreEl.textContent = p2Total;
}

function getPitVisualCount(pitIndex) {
    const pitEl = igisoroBoard.children[pitIndex];
    if (!pitEl) return 0;
    const badge = pitEl.querySelector('.seed-count');
    return badge ? parseInt(badge.textContent) : 0;
}

function updatePitVisual(pitIndex, count) {
    const pitEl = igisoroBoard.children[pitIndex];
    if (!pitEl) return;
    
    pitEl.innerHTML = '';
    
    if (count > 0) {
        const countBadge = document.createElement('div');
        countBadge.className = 'seed-count';
        countBadge.textContent = count;
        pitEl.appendChild(countBadge);

        const seedsContainer = document.createElement('div');
        seedsContainer.className = 'seeds-container';
        
        const displaySeeds = Math.min(count, 6);
        for(let s = 0; s < displaySeeds; s++) {
            const seed = document.createElement('div');
            seed.className = 'seed';
            seed.style.top = `${Math.random() * 60 + 10}%`;
            seed.style.left = `${Math.random() * 60 + 10}%`;
            seedsContainer.appendChild(seed);
        }
        pitEl.appendChild(seedsContainer);
    }

    pitEl.classList.add('highlight-action');
    setTimeout(() => pitEl.classList.remove('highlight-action'), 200);
}

function renderGameFinal(game) {
    currentGame = game;
    igisoroBoard.innerHTML = '';

    const isMyTurn = game.turn === myPlayerIndex;
    
    if (isMyTurn) {
        turnIndicator.textContent = "Your Turn!";
        turnIndicator.classList.add('my-turn');
    } else {
        const oppName = myPlayerIndex === 0 ? p2Name.textContent : p1Name.textContent;
        if (oppName === 'AI Bot') {
            turnIndicator.textContent = "AI is thinking...";
        } else {
            turnIndicator.textContent = "Opponent's Turn";
        }
        turnIndicator.classList.remove('my-turn');
    }

    // Highlight active player info
    document.querySelector('.p1-info').classList.toggle('active-player', game.turn === 0);
    document.querySelector('.p2-info').classList.toggle('active-player', game.turn === 1);

    const minPit = myPlayerIndex === 0 ? 16 : 0;
    const maxPit = myPlayerIndex === 0 ? 31 : 15;

    for (let i = 0; i < 32; i++) {
        const pit = document.createElement('div');
        pit.className = 'pit';
        
        const seedsCount = game.board[i];
        
        if (seedsCount > 0) {
            const countBadge = document.createElement('div');
            countBadge.className = 'seed-count';
            countBadge.textContent = seedsCount;
            pit.appendChild(countBadge);

            const seedsContainer = document.createElement('div');
            seedsContainer.className = 'seeds-container';
            
            // visually add max 6 seeds to avoid crowding
            const displaySeeds = Math.min(seedsCount, 6);
            for(let s = 0; s < displaySeeds; s++) {
                const seed = document.createElement('div');
                seed.className = 'seed';
                
                // Randomly position within container
                const top = Math.random() * 60 + 10;
                const left = Math.random() * 60 + 10;
                seed.style.top = `${top}%`;
                seed.style.left = `${left}%`;
                
                seedsContainer.appendChild(seed);
            }
            pit.appendChild(seedsContainer);
        }

        // Add interactivity if it's my turn, no pending actions, and it's my pit
        if (isMyTurn && !game.pendingCapture && !game.pendingRetreat && i >= minPit && i <= maxPit) {
            pit.classList.add('interactive');
            if (seedsCount > 1) {
                pit.classList.add('valid');
                pit.onclick = () => {
                    socket.emit('makeMove', { roomId: myRoomId, pitIndex: i });
                };
            } else {
                pit.classList.add('invalid');
                pit.title = "Must choose a pit with more than 1 seed";
            }
        }

        igisoroBoard.appendChild(pit);
    }

    let p2Total = 0;
    for(let i=0; i<=15; i++) p2Total += game.board[i];
    let p1Total = 0;
    for(let i=16; i<=31; i++) p1Total += game.board[i];
    if (p1ScoreEl) p1ScoreEl.textContent = p1Total;
    if (p2ScoreEl) p2ScoreEl.textContent = p2Total;

    // If I'm Player 2, visually the board should be flipped so I sit at the bottom.
    // However, the rules of grid assignment say:
    // P2 territory is 0-15 (Grid rows 1 & 2).
    // If I am P2, I should see my territory at the bottom.
    // We can do this easily by rotating the board 180 degrees using CSS!
    if (myPlayerIndex === 1) {
        igisoroBoard.style.transform = 'rotate(180deg)';
        // But we must also rotate the seeds and counts back so they don't look upside down
        const children = igisoroBoard.querySelectorAll('.pit');
        children.forEach(child => {
            child.style.transform = 'rotate(180deg)';
        });
    } else {
        igisoroBoard.style.transform = 'none';
    }
}
