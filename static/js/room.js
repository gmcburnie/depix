const socket = io();
const roomCode = window.ROOM_CODE;
let joined = false;
let isOrganiser = false;

const joinForm = document.getElementById('join-room-form');
const startButton = document.getElementById('start-game');
const lobbyPanel = document.getElementById('lobby-panel');
const gamePanel = document.getElementById('game-panel');
const playerList = document.getElementById('player-list');
const scoreList = document.getElementById('score-list');
const roundMessage = document.getElementById('round-message');

joinForm.addEventListener('submit', (event) => {
  event.preventDefault();
  socket.emit('join_room_event', {
    roomCode,
    name: document.getElementById('player-name').value,
    avatar: document.getElementById('avatar').value,
    password: document.getElementById('room-password').value,
  });
});

startButton.addEventListener('click', () => {
  socket.emit('start_game', { roomCode });
});

document.getElementById('guess-form').addEventListener('submit', (event) => {
  event.preventDefault();
  socket.emit('submit_guess', { roomCode, guess: document.getElementById('guess-input').value });
  document.getElementById('guess-input').value = '';
});

function updateScoreboard(players) {
  scoreList.innerHTML = '';
  players.forEach((player) => {
    const item = document.createElement('li');
    item.textContent = `${player.avatar} ${player.name} — ${player.score}`;
    scoreList.appendChild(item);
  });
}

function pixelDraw(imageData, pixelSize) {
  const canvas = document.getElementById('image-canvas');
  const ctx = canvas.getContext('2d');
  const image = new Image();
  image.onload = () => {
    ctx.imageSmoothingEnabled = false;
    if (pixelSize === 0) {
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      return;
    }
    const sw = Math.max(1, Math.floor(canvas.width / pixelSize));
    const sh = Math.max(1, Math.floor(canvas.height / pixelSize));
    ctx.drawImage(image, 0, 0, sw, sh);
    ctx.drawImage(canvas, 0, 0, sw, sh, 0, 0, canvas.width, canvas.height);
  };
  image.src = imageData;
}

socket.on('joined_room', (payload) => {
  joined = true;
  isOrganiser = payload.isOrganiser;
  joinForm.classList.add('hidden');
  if (isOrganiser) {
    startButton.classList.remove('hidden');
  }
});

socket.on('lobby_update', (payload) => {
  playerList.innerHTML = '';
  payload.players.forEach((player) => {
    const li = document.createElement('li');
    li.textContent = `${player.avatar} ${player.name}${player.isOrganiser ? ' (organiser)' : ''}`;
    playerList.appendChild(li);
  });

  if (payload.locked || payload.status === 'in_game') {
    lobbyPanel.classList.add('hidden');
    gamePanel.classList.remove('hidden');
  }
});

socket.on('round_state', (payload) => {
  document.getElementById('round-title').textContent = `Round ${payload.roundNumber} / ${payload.totalRounds}`;
  document.getElementById('points').textContent = payload.points;
  document.getElementById('timer').textContent = payload.timeRemaining;
  roundMessage.textContent = 'Guess the picture!';
  updateScoreboard(payload.scoreboard);
  pixelDraw(payload.imageData, payload.pixelSize);
});

socket.on('tick', (payload) => {
  document.getElementById('timer').textContent = payload.seconds;
});

socket.on('round_won', (payload) => {
  roundMessage.textContent = `${payload.winner} guessed correctly: ${payload.answer}`;
  updateScoreboard(payload.scoreboard);
});

socket.on('round_revealed', (payload) => {
  roundMessage.textContent = `No winner this round. Answer: ${payload.answer}`;
  updateScoreboard(payload.scoreboard);
});

socket.on('game_finished', (payload) => {
  roundMessage.textContent = 'Game complete!';
  updateScoreboard(payload.players);
});

socket.on('guess_result', () => {
  roundMessage.textContent = 'Not correct. Wait for the next reveal to guess again.';
});

socket.on('error_message', (payload) => {
  roundMessage.textContent = payload.message;
  if (!joined) {
    alert(payload.message);
  }
});
