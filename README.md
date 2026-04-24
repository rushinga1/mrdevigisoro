# Igisoro Multiplayer Game

A professional, real-time multiplayer implementation of the traditional Rwandan board game, Igisoro.

## 🚀 Live Demo
**Live URL:** [Insert Vercel/Render Live URL here]

*(Note: For the best multiplayer experience, ensure both players join the same Room Code.)*

## 🎮 How to Play

### Setup
- The board consists of 4 rows of 8 pits.
- Each player controls the two rows closest to them (16 pits total).
- The game starts with 4 seeds in each pit of the **back row**, while the front row remains empty.

### Turn Mechanics
- On your turn, choose a pit from your territory that contains **more than 1 seed**.
- The seeds are picked up and sown **counter-clockwise** around your own territory, one seed per pit.
- **Relay Sowing:** If the last seed falls into a pit that is NOT empty (meaning it had seeds in it before your seed landed, resulting in > 1 seed), you immediately pick up all seeds from that pit and continue sowing.
- If the last seed falls into an empty pit (resulting in exactly 1 seed), your turn ends.

### Capture (Catching Opponent's Seeds)
- If the last seed of your turn falls into your **front row** and the pit is NOT empty, AND the two opposite pits in the opponent's territory contain seeds, you may choose to **Capture**.
- When you Capture: You take the seeds from both opponent pits (plus the seeds in your pit), add them to your hand, and begin sowing again from the **original pit** where you started your turn.
- If you choose to **Pass**, your opponent is given the option to **Retreat** (moving seeds from any of their front row pits to the adjacent back row pit).

### Winning the Game
- A player wins when their opponent has **no legal moves left** (all their pits are either empty or contain only a single seed).

## 🛠 Features
- **Real-time Multiplayer:** Play against a friend instantly using a Room Code via Socket.io.
- **Theme Support:** Beautiful glassmorphism UI with both **Light** and **Dark** mode support.
- **Interactive Board:** Fluid animations and intuitive UI highlighting your valid moves.
- **Strict Rule Enforcement:** Game logic on the server to prevent cheating and enforce Igisoro rules exactly.

## 💻 Running Locally

### Prerequisites
- [Node.js](https://nodejs.org/) installed on your machine.

### Setup Instructions
1. Clone the repository or extract the ZIP file.
2. Open a terminal in the project directory.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the local server:
   ```bash
   npm start
   ```
   *(If `npm start` does not work, use `node server.js`)*
5. Open your browser and navigate to `http://localhost:3000`.
6. Open a second browser window (or incognito mode) to the same URL to act as the second player.
7. Player 1 enters a username and clicks "Host a Game". Share the generated Room Code.
8. Player 2 enters a username, enters the Room Code, and clicks "Join Game".

## 🏗 Built With
- **Frontend:** Vanilla HTML, CSS, JavaScript (No Heavy Frameworks)
- **Backend:** Node.js, Express
- **Realtime Comms:** Socket.io
- **Styling:** CSS Grid, Flexbox, Custom CSS Variables

---
**Enjoy the game and sow your seeds wisely! 🌾**
