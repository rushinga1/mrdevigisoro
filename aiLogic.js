    // Simple AI Logic for Igisoro

/**
 * Determines the next move for the AI (Player 2).
 * @param {Object} game The current game state.
 * @returns {number} The pit index to start sowing from.
 */
function getAiMove(game) {
    // AI is always Player index 1 (pits 0 to 15)
    const validPits = [];
    for (let i = 0; i <= 15; i++) {
        if (game.board[i] > 1) {
            validPits.push(i);
        }
    }

    if (validPits.length === 0) return -1; // No valid moves

    // Basic AI: Pick a random valid pit
    // A more advanced AI would simulate moves and pick the one leading to a capture.
    const randomIdx = Math.floor(Math.random() * validPits.length);
    return validPits[randomIdx];
}

/**
 * Determines if the AI should capture or pass.
 * @returns {boolean} True to capture, false to pass.
 */
function getAiCaptureDecision() {
    // AI always chooses to capture because it's usually the best move.
    return true;
}

/**
 * Determines which pit the AI should retreat from.
 * @param {Object} game The current game state.
 * @returns {number} The front pit index to retreat from, or -1 to stay.
 */
function getAiRetreatDecision(game) {
    // AI front row is 8..15
    const validRetreatPits = [];
    for (let i = 8; i <= 15; i++) {
        if (game.board[i] > 0) {
            validRetreatPits.push(i);
        }
    }

    // 50% chance to retreat if there are valid pits
    if (validRetreatPits.length > 0 && Math.random() > 0.5) {
        const randomIdx = Math.floor(Math.random() * validRetreatPits.length);
        return validRetreatPits[randomIdx];
    }

    return -1; // Stay
}

module.exports = {
    getAiMove,
    getAiCaptureDecision,
    getAiRetreatDecision
};
