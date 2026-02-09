const socket = io();
const roomCode = window.ROOM_CODE;
const organiserToken = sessionStorage.getItem(`organiserToken:${roomCode}`) || '';
let joined = false;
let isOrganiser = false;

const joinForm = document.getElementById('join-room-form');
const startButton = document.getElementById('start-game');
const lobbyPanel = document.getElementById('lobby-panel');
const gamePanel = document.getElementById('game-panel');
const playerList = document.getElementById('player-list');
const scoreList = document.getElementById('score-list');
const roundMessage = document.getElementById('round-message');
const confettiCanvas = document.getElementById('confetti-canvas');
const confettiCtx = confettiCanvas.getContext('2d');
let confettiAnimationId = null;
let confettiStopAt = 0;
let confettiParticles = [];

joinForm.addEventListener('submit', (event) => {
  event.preventDefault();
  socket.emit('join_room_event', {
    roomCode,
    name: document.getElementById('player-name').value,
    avatar: document.getElementById('avatar').value,
    password: document.getElementById('room-password').value,
    organiserToken,
  });
});

startButton.addEventListener('click', () => {
  socket.emit('start_game', { roomCode, organiserToken });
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

function resizeConfettiCanvas() {
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
}

function createConfettiParticle() {
  const colors = ['#f94144', '#f3722c', '#f9c74f', '#90be6d', '#43aa8b', '#577590', '#277da1'];
  return {
    x: Math.random() * confettiCanvas.width,
    y: -20 - Math.random() * confettiCanvas.height * 0.3,
    w: 6 + Math.random() * 8,
    h: 8 + Math.random() * 10,
    vx: -1.5 + Math.random() * 3,
    vy: 2 + Math.random() * 3.5,
    gravity: 0.06 + Math.random() * 0.09,
    tilt: Math.random() * Math.PI,
    tiltSpeed: 0.05 + Math.random() * 0.07,
    color: colors[Math.floor(Math.random() * colors.length)],
  };
}

function drawConfettiFrame() {
  confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  confettiParticles.forEach((particle) => {
    particle.vy += particle.gravity;
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.tilt += particle.tiltSpeed;

    confettiCtx.save();
    confettiCtx.translate(particle.x, particle.y);
    confettiCtx.rotate(Math.sin(particle.tilt));
    confettiCtx.fillStyle = particle.color;
    confettiCtx.fillRect(-particle.w / 2, -particle.h / 2, particle.w, particle.h);
    confettiCtx.restore();
  });

  confettiParticles = confettiParticles.filter((particle) => {
    return particle.y < confettiCanvas.height + 30 && particle.x > -40 && particle.x < confettiCanvas.width + 40;
  });

  if (Date.now() < confettiStopAt) {
    while (confettiParticles.length < 220) {
      confettiParticles.push(createConfettiParticle());
    }
    confettiAnimationId = requestAnimationFrame(drawConfettiFrame);
    return;
  }

  if (confettiParticles.length > 0) {
    confettiAnimationId = requestAnimationFrame(drawConfettiFrame);
    return;
  }

  confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  confettiAnimationId = null;
}

function launchConfetti(durationMs = 4500) {
  resizeConfettiCanvas();
  confettiStopAt = Date.now() + durationMs;
  if (!confettiAnimationId) {
    confettiParticles = [];
    confettiAnimationId = requestAnimationFrame(drawConfettiFrame);
  }
}

resizeConfettiCanvas();
window.addEventListener('resize', resizeConfettiCanvas);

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
  roundMessage.textContent = `${payload.winner} guessed correctly and scored ${payload.pointsAwarded} points. Answer: ${payload.answer}`;
  pixelDraw(payload.imageData, 0);
  updateScoreboard(payload.scoreboard);
});

socket.on('round_revealed', (payload) => {
  roundMessage.textContent = `No winner this round. Answer: ${payload.answer}`;
  updateScoreboard(payload.scoreboard);
});

socket.on('game_finished', (payload) => {
  if (payload.players.length > 0) {
    const topScore = payload.players[0].score;
    const topPlayers = payload.players.filter((player) => player.score === topScore);
    if (topPlayers.length > 1) {
      const names = topPlayers.map((player) => player.name).join(', ');
      roundMessage.textContent = `It's a tie! ${names} share the win with ${topScore} points.`;
    } else {
      const winner = payload.players[0];
      roundMessage.textContent = `${winner.name} wins with ${winner.score} points!`;
    }
  } else {
    roundMessage.textContent = 'Game complete!';
  }
  launchConfetti();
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
