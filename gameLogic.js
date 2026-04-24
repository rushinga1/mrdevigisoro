const P0_NEXT_CCW = {
    24:25, 25:26, 26:27, 27:28, 28:29, 29:30, 30:31, 31:23,
    23:22, 22:21, 21:20, 20:19, 19:18, 18:17, 17:16, 16:24
};

const P1_NEXT_CCW = {
    7:6, 6:5, 5:4, 4:3, 3:2, 2:1, 1:0, 0:8,
    8:9, 9:10, 10:11, 11:12, 12:13, 13:14, 14:15, 15:7
};

function createGame(p1Id, p2Id) {
    const board = new Array(32).fill(0);
    // Initialize P1 back row
    for(let i=24; i<=31; i++) board[i] = 4;
    // Initialize P2 back row
    for(let i=0; i<=7; i++) board[i] = 4;

    return {
        board,
        turn: 0, // 0 for P1, 1 for P2
        players: [p1Id, p2Id],
        pendingCapture: false,
        pendingRetreat: false,
        captureData: null,
        retreatData: null,
        originalStartPit: null,
        actionLog: []
    };
}

function getNextPit(pit, playerIndex) {
    return playerIndex === 0 ? P0_NEXT_CCW[pit] : P1_NEXT_CCW[pit];
}

function checkWin(game) {
    // Check total seeds for each player
    let p0Total = 0;
    for (let i = 16; i <= 31; i++) p0Total += game.board[i];
    
    let p1Total = 0;
    for (let i = 0; i <= 15; i++) p1Total += game.board[i];

    // If a player has 0, 1, or 2 seeds, they lose
    if (p0Total <= 2) return 1; // Player 2 wins
    if (p1Total <= 2) return 0; // Player 1 wins

    // Check if current turn player has any valid moves (standard rule)
    const playerIndex = game.turn;
    const startIdx = playerIndex === 0 ? 16 : 0;
    const endIdx = playerIndex === 0 ? 31 : 15;
    
    let hasMove = false;
    for(let i = startIdx; i <= endIdx; i++) {
        if(game.board[i] > 1) {
            hasMove = true;
            break;
        }
    }

    if(!hasMove) {
        // Current player loses, other player wins
        return playerIndex === 0 ? 1 : 0;
    }
    return null;
}

function makeMove(game, startPit, playerIndex) {
    if (game.pendingCapture || game.pendingRetreat) {
        return { error: 'Waiting for player decision' };
    }

    const minPit = playerIndex === 0 ? 16 : 0;
    const maxPit = playerIndex === 0 ? 31 : 15;

    if (startPit < minPit || startPit > maxPit) {
        return { error: 'Invalid pit selection' };
    }

    if (game.board[startPit] <= 1) {
        return { error: 'Must choose a pit with more than 1 seed' };
    }

    game.actionLog = [];
    game.originalStartPit = startPit;
    let currentPit = startPit;
    let seeds = game.board[currentPit];
    game.board[currentPit] = 0;

    game.actionLog.push({ type: 'pickup', pit: currentPit, amount: seeds });

    // Sowing phase
    while(seeds > 0) {
        currentPit = getNextPit(currentPit, playerIndex);
        game.board[currentPit]++;
        seeds--;
        game.actionLog.push({ type: 'drop', pit: currentPit });
    }

    // Finished sowing
    return resolveSowEnd(game, currentPit, playerIndex);
}

function resolveSowEnd(game, lastPit, playerIndex, depth = 0) {
    if (depth > 500) {
        // Prevent infinite relay loops
        game.turn = game.turn === 0 ? 1 : 0;
        return { success: true };
    }

    if (game.board[lastPit] > 1) {
        // Check capture conditions
        const isP0Front = playerIndex === 0 && lastPit >= 16 && lastPit <= 23;
        const isP1Front = playerIndex === 1 && lastPit >= 8 && lastPit <= 15;

        let oppFront = -1;
        let oppBack = -1;

        if (isP0Front) {
            oppFront = lastPit - 8;
            oppBack = lastPit - 16;
        } else if (isP1Front) {
            oppFront = lastPit + 8;
            oppBack = lastPit + 16;
        }

        let canCapture = false;
        if (oppFront !== -1 && oppBack !== -1) {
            if (game.board[oppFront] > 0 && game.board[oppBack] > 0) {
                canCapture = true;
            }
        }

        if (canCapture) {
            game.pendingCapture = true;
            game.captureData = { lastPit, oppFront, oppBack };
            return { success: true };
        } else {
            // Continuous sowing
            let seeds = game.board[lastPit];
            game.board[lastPit] = 0;
            
            game.actionLog.push({ type: 'pickup', pit: lastPit, amount: seeds });

            let currentPit = lastPit;
            while(seeds > 0) {
                currentPit = getNextPit(currentPit, playerIndex);
                game.board[currentPit]++;
                seeds--;
                game.actionLog.push({ type: 'drop', pit: currentPit });
            }
            return resolveSowEnd(game, currentPit, playerIndex, depth + 1);
        }
    } else {
        // End turn
        game.turn = game.turn === 0 ? 1 : 0;
        return { success: true };
    }
}

function applyCapture(game) {
    if (!game.pendingCapture) return;

    game.actionLog = [];

    const { lastPit, oppFront, oppBack } = game.captureData;
    const playerIndex = game.turn;
    
    let capturedSeeds = game.board[lastPit] + game.board[oppFront] + game.board[oppBack];
    game.board[lastPit] = 0;
    game.board[oppFront] = 0;
    game.board[oppBack] = 0;

    game.actionLog.push({ type: 'capture', pits: [lastPit, oppFront, oppBack] });

    game.pendingCapture = false;
    game.captureData = null;

    // Continue sowing from original start pit
    let currentPit = game.originalStartPit;
    let seeds = capturedSeeds;
    
    game.actionLog.push({ type: 'pickup', pit: currentPit, amount: seeds, isVirtual: true });

    while(seeds > 0) {
        currentPit = getNextPit(currentPit, playerIndex);
        game.board[currentPit]++;
        seeds--;
        game.actionLog.push({ type: 'drop', pit: currentPit });
    }

    resolveSowEnd(game, currentPit, playerIndex);
}

function applyPass(game) {
    if (!game.pendingCapture) return;
    
    game.actionLog = [];
    game.pendingCapture = false;
    game.pendingRetreat = true; // Now opponent can retreat
    game.retreatData = { 
        lastPit: game.captureData.lastPit
    };
    game.captureData = null;
}

function applyRetreat(game, frontPitIndex) {
    if (!game.pendingRetreat) return;
    
    game.actionLog = [];

    // Opponent is game.turn === 0 ? 1 : 0
    const oppIndex = game.turn === 0 ? 1 : 0;
    
    // Validate frontPitIndex belongs to opponent's front row
    const isValidP0 = oppIndex === 0 && frontPitIndex >= 16 && frontPitIndex <= 23;
    const isValidP1 = oppIndex === 1 && frontPitIndex >= 8 && frontPitIndex <= 15;

    if ((isValidP0 || isValidP1) && game.board[frontPitIndex] > 0) {
        // Move to adjacent backrow
        const backPitIndex = oppIndex === 0 ? frontPitIndex + 8 : frontPitIndex - 8;
        game.actionLog.push({ type: 'retreat', from: frontPitIndex, to: backPitIndex, amount: game.board[frontPitIndex] });
        game.board[backPitIndex] += game.board[frontPitIndex];
        game.board[frontPitIndex] = 0;
    }

    game.pendingRetreat = false;
    const { lastPit } = game.retreatData;
    game.retreatData = null;

    // Current player continues sowing from lastPit
    const playerIndex = game.turn;
    let seeds = game.board[lastPit];
    game.board[lastPit] = 0;
    
    game.actionLog.push({ type: 'pickup', pit: lastPit, amount: seeds });

    let currentPit = lastPit;
    while(seeds > 0) {
        currentPit = getNextPit(currentPit, playerIndex);
        game.board[currentPit]++;
        seeds--;
        game.actionLog.push({ type: 'drop', pit: currentPit });
    }
    
    resolveSowEnd(game, currentPit, playerIndex);
}

module.exports = {
    createGame,
    makeMove,
    checkWin,
    applyCapture,
    applyPass,
    applyRetreat
};
