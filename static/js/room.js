const socket = io();
const roomCode = window.ROOM_CODE;
const organiserToken = sessionStorage.getItem(`organiserToken:${roomCode}`) || '';
let joined = false;
let isOrganiser = false;
let lastSubmittedGuess = '';

const joinForm = document.getElementById('join-room-form');
const startButton = document.getElementById('start-game');
const lobbyPanel = document.getElementById('lobby-panel');
const gamePanel = document.getElementById('game-panel');
const avatarDropdown = document.getElementById('avatar-dropdown');
const avatarTrigger = document.getElementById('avatar-trigger');
const avatarMenu = document.getElementById('avatar-menu');
const avatarInput = document.getElementById('avatar');
const playerList = document.getElementById('player-list');
const scoreList = document.getElementById('score-list');
const roundMessage = document.getElementById('round-message');
const roundClue = document.getElementById('round-clue');
const timerElement = document.getElementById('timer');
const guessInput = document.getElementById('guess-input');
const guessPopups = document.getElementById('guess-popups');
const confettiCanvas = document.getElementById('confetti-canvas');
const confettiCtx = confettiCanvas.getContext('2d');
let confettiAnimationId = null;
let confettiStopAt = 0;
let confettiParticles = [];
const messageClasses = ['message-round-win', 'message-game-win', 'message-game-tie'];

const avatarOptions = [
  { id: 'cat', label: 'Cat' },
  { id: 'dog', label: 'Dog' },
  { id: 'fox', label: 'Fox' },
  { id: 'frog', label: 'Frog' },
  { id: 'panda', label: 'Panda' },
  { id: 'monkey', label: 'Monkey' },
  { id: 'octopus', label: 'Octopus' },
  { id: 'dino', label: 'Dinosaur' },
  { id: 'trex', label: 'T-Rex' },
  { id: 'robot', label: 'Robot' },
  { id: 'alien', label: 'Alien' },
  { id: 'monster', label: 'Monster' },
];

const pixelColor = {
  K: '#1A1A1A',
  W: '#FFFFFF',
  R: '#FF5C7A',
  O: '#FF9F1C',
  Y: '#FFE66D',
  G: '#7DFF5F',
  C: '#5CE1FF',
  B: '#5B8CFF',
  P: '#C77DFF',
  N: '#B07D4F',
  T: '#3DDC97',
  M: '#FF4FD8',
};

const avatarPatterns = {
  cat: [
    '...MM..MM...',
    '..MMMMMMMM..',
    '.MMYYYYYYMM.',
    '.MYYMYYMYYM.',
    '.MYYYYYYYYM.',
    '..MYYYYYYM..',
    '..MMYYYYMM..',
    '...MYYYYM...',
    '...MYYYYM...',
    '..MMYMMYMM..',
    '..M..MM..M..',
    '............',
  ],
  dog: [
    '..GG..GG....',
    '.GGGGGGGG...',
    '.GGYYYYYYG..',
    '.GYGYGGYGY..',
    '.GGYYYYYYG..',
    '..GGGGGGG...',
    '..GGNNNNG...',
    '...GNNNNG...',
    '...GNNNNG...',
    '..GGN..NGG..',
    '..G....N.G..',
    '............',
  ],
  fox: [
    '...OO..OO...',
    '..OOOOOOOO..',
    '.OOYYYYYYOO.',
    '.OYYYYYYYYO.',
    '.OYOWYYWOYO.',
    '..OYYYYYYO..',
    '..OOYYYYOO..',
    '...OYYYYO...',
    '..OOYYYYOO..',
    '.OONYNNYNO..',
    '..O..NN..O..',
    '............',
  ],
  frog: [
    '..GG..GG....',
    '.GGGGGGGG...',
    '.GGYYYYYYG..',
    '.GYGYGGYGY..',
    '.GGYYYYYYG..',
    '..GGGGGGG...',
    '..GGTTTTG...',
    '...GTTTTG...',
    '...GTTTTG...',
    '..GGT..TGG..',
    '..G....T.G..',
    '............',
  ],
  panda: [
    '..KK..KK....',
    '.KKWWWWKK...',
    '.KWKWWWWKW..',
    '.KWWYWWYWK..',
    '.KWWWWWWWK..',
    '..KWWWWWK...',
    '..KKWWWWK...',
    '...KWWWWK...',
    '...KWWWWK...',
    '..KKW..WKK..',
    '..K....W.K..',
    '............',
  ],
  monkey: [
    '...NN..NN...',
    '..NNNNNNNN..',
    '.NNYYYYYYNN.',
    '.NYYNNNNYYN.',
    '.NYYYYYYYYN.',
    '..NYYYYYYN..',
    '..NNYYYYNN..',
    '...NNNNNN...',
    '...NNYYNN...',
    '..NNN..NNN..',
    '..N....N.N..',
    '............',
  ],
  octopus: [
    '....MMMM....',
    '..MMMMMMMM..',
    '.MMYYYYYYMM.',
    '.MYMYMMMMYM.',
    '.MMYYYYYYMM.',
    '..MMMMMMMM..',
    '..M.MMM.M...',
    '.MM.MMM.MM..',
    '.M..M.M..M..',
    '...MM.MM....',
    '...M...M....',
    '............',
  ],
  dino: [
    '....GGGGG...',
    '...GGGGGGG..',
    '..GGYYYYGG..',
    '..GGGGGGGG..',
    '..GGGGGGG...',
    '..GGGGGG....',
    '..GGGGG.....',
    '..GGGGGG....',
    '..GGGGGGG...',
    '...G..GG....',
    '...G..G.....',
    '............',
  ],
  trex: [
    '...GGGGGG...',
    '..GGGGGGGG..',
    '.GGYYYYGGG..',
    '.GGGGGGGGG..',
    '.GGGGGGGG...',
    '.GGGGGGG....',
    '.GGGGGG.....',
    '.GGGGGGG....',
    '..GGGGGG....',
    '...GG.GG....',
    '...G...G....',
    '............',
  ],
  robot: [
    '..CCCCCCCC..',
    '.CCBCCCCBCC.',
    '.CCYYYYYYCC.',
    '.CCYCCCCYCC.',
    '.CCYYYYYYCC.',
    '.CCCCCCCCCC.',
    '.CCCTTTTCCC.',
    '..CCTTTTCC..',
    '..CCTTTTCC..',
    '.CCCT..TCCC.',
    '.CC....T.CC.',
    '............',
  ],
  alien: [
    '...PP..PP...',
    '..PPPPPPPP..',
    '.PPCCCCCCPP.',
    '.PCCYCCYCCP.',
    '.PCCCCCCCCP.',
    '..PCCCCCCP..',
    '..PPCCCCPP..',
    '...PCCCCP...',
    '..PPCCCCPP..',
    '.PPCP..PCPP.',
    '..P....P.P..',
    '............',
  ],
  monster: [
    '..MMMMMMMM..',
    '.MMMGGGGMMM.',
    '.MMYMMMMYMM.',
    '.MMMMMMMMMM.',
    '.MMMYMMYMMM.',
    '..MMMMMMMM..',
    '..MMRRRRMM..',
    '...MRRRRM...',
    '...MRRRRM...',
    '..MMR..RMM..',
    '..M....R.M..',
    '............',
  ],
};

joinForm.addEventListener('submit', (event) => {
  event.preventDefault();
  socket.emit('join_room_event', {
    roomCode,
    name: document.getElementById('player-name').value,
    avatar: avatarInput.value,
    password: document.getElementById('room-password').value,
    organiserToken,
  });
});

startButton.addEventListener('click', () => {
  socket.emit('start_game', { roomCode, organiserToken });
});

document.getElementById('guess-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const guessText = guessInput.value.trim();
  if (!guessText) {
    return;
  }
  lastSubmittedGuess = guessText;
  socket.emit('submit_guess', { roomCode, guess: guessText });
  guessInput.value = '';
});

function buildSpriteSvg(avatarId) {
  const pattern = avatarPatterns[avatarId] || avatarPatterns.robot;
  const size = pattern.length;
  const rects = [];
  pattern.forEach((row, y) => {
    [...row].forEach((key, x) => {
      const fill = pixelColor[key];
      if (fill) {
        rects.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${fill}"/>`);
      }
    });
  });
  return `<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="${avatarId}">${rects.join('')}</svg>`;
}

function createAvatarSprite(avatarId) {
  const validId = avatarPatterns[avatarId] ? avatarId : 'robot';
  const sprite = document.createElement('span');
  sprite.className = 'avatar-sprite';
  sprite.title = validId;
  sprite.innerHTML = buildSpriteSvg(validId);
  return sprite;
}

function setAvatarTrigger(avatarId) {
  const option = avatarOptions.find((item) => item.id === avatarId) || avatarOptions[0];
  avatarTrigger.innerHTML = '';
  avatarTrigger.appendChild(createAvatarSprite(option.id));

  const label = document.createElement('span');
  label.textContent = option.label;
  avatarTrigger.appendChild(label);

  const caret = document.createElement('span');
  caret.className = 'avatar-caret';
  caret.textContent = 'v';
  avatarTrigger.appendChild(caret);
}

function closeAvatarMenu() {
  avatarMenu.classList.add('hidden');
  avatarTrigger.setAttribute('aria-expanded', 'false');
}

function openAvatarMenu() {
  avatarMenu.classList.remove('hidden');
  avatarTrigger.setAttribute('aria-expanded', 'true');
}

function toggleAvatarMenu() {
  if (avatarMenu.classList.contains('hidden')) {
    openAvatarMenu();
  } else {
    closeAvatarMenu();
  }
}

function pickAvatar(avatarId) {
  const validId = avatarPatterns[avatarId] ? avatarId : 'robot';
  avatarInput.value = validId;
  setAvatarTrigger(validId);
  closeAvatarMenu();
}

function initAvatarPicker() {
  avatarMenu.innerHTML = '';
  avatarOptions.forEach((option) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'avatar-option';
    button.setAttribute('role', 'option');
    button.setAttribute('data-avatar', option.id);
    button.appendChild(createAvatarSprite(option.id));

    const text = document.createElement('span');
    text.textContent = option.label;
    button.appendChild(text);

    button.addEventListener('click', () => pickAvatar(option.id));
    avatarMenu.appendChild(button);
  });

  avatarTrigger.addEventListener('click', toggleAvatarMenu);
  document.addEventListener('click', (event) => {
    if (!avatarDropdown.contains(event.target)) {
      closeAvatarMenu();
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeAvatarMenu();
    }
  });

  pickAvatar(avatarInput.value || 'cat');
}

function updateScoreboard(players) {
  scoreList.innerHTML = '';
  players.forEach((player) => {
    const item = document.createElement('li');
    item.className = 'score-item';
    item.appendChild(createAvatarSprite(player.avatar));
    const text = document.createElement('span');
    text.textContent = `${player.name} - ${player.score}`;
    item.appendChild(text);
    scoreList.appendChild(item);
  });
}

function setRoundMessage(text, variant = '') {
  roundMessage.textContent = text;
  messageClasses.forEach((className) => roundMessage.classList.remove(className));
  if (variant) {
    roundMessage.classList.add(variant);
  }
}

function drawContainedImage(ctx, image, pixelSize) {
  const canvas = ctx.canvas;
  const canvasW = canvas.width;
  const canvasH = canvas.height;
  const scale = Math.min(canvasW / image.width, canvasH / image.height);
  const drawW = Math.max(1, Math.floor(image.width * scale));
  const drawH = Math.max(1, Math.floor(image.height * scale));
  const offsetX = Math.floor((canvasW - drawW) / 2);
  const offsetY = Math.floor((canvasH - drawH) / 2);

  ctx.clearRect(0, 0, canvasW, canvasH);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, canvasW, canvasH);

  if (pixelSize === 0) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(image, offsetX, offsetY, drawW, drawH);
    return;
  }

  const pixelW = Math.max(1, Math.floor(drawW / pixelSize));
  const pixelH = Math.max(1, Math.floor(drawH / pixelSize));
  const offscreen = document.createElement('canvas');
  offscreen.width = pixelW;
  offscreen.height = pixelH;
  const offCtx = offscreen.getContext('2d');
  offCtx.imageSmoothingEnabled = true;
  offCtx.drawImage(image, 0, 0, pixelW, pixelH);

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(offscreen, 0, 0, pixelW, pixelH, offsetX, offsetY, drawW, drawH);
}

function pixelDraw(imageData, pixelSize) {
  const canvas = document.getElementById('image-canvas');
  const ctx = canvas.getContext('2d');
  const image = new Image();
  image.onload = () => {
    drawContainedImage(ctx, image, pixelSize);
  };
  image.src = imageData;
}

function resizeConfettiCanvas() {
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
}

function createConfettiParticle() {
  const colors = ['#00F5FF', '#FF2FD2', '#A6FF00', '#FFE600'];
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

function showGuessPopup(guessText) {
  if (!guessText) {
    return;
  }
  const popup = document.createElement('div');
  popup.className = 'guess-popup';

  const avatarId = avatarInput.value || 'robot';
  popup.appendChild(createAvatarSprite(avatarId));

  const bubble = document.createElement('div');
  bubble.className = 'guess-bubble';
  bubble.textContent = guessText;
  popup.appendChild(bubble);

  const maxLeft = Math.max(20, window.innerWidth - 260);
  popup.style.left = `${Math.floor(20 + Math.random() * (maxLeft - 20))}px`;
  popup.style.bottom = `${Math.floor(8 + Math.random() * 85)}px`;

  guessPopups.appendChild(popup);
  setTimeout(() => popup.remove(), 2600);
}

resizeConfettiCanvas();
window.addEventListener('resize', resizeConfettiCanvas);
initAvatarPicker();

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
    li.className = 'player-item';
    li.appendChild(createAvatarSprite(player.avatar));
    const text = document.createElement('span');
    text.textContent = `${player.name}${player.isOrganiser ? ' (organiser)' : ''}`;
    li.appendChild(text);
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
  timerElement.textContent = payload.timeRemaining;
  timerElement.classList.toggle('timer-critical', payload.timeRemaining <= 5);
  if (payload.clue) {
    roundClue.textContent = `Clue: ${payload.clue}`;
    roundClue.classList.remove('hidden');
  } else {
    roundClue.textContent = '';
    roundClue.classList.add('hidden');
  }
  setRoundMessage('Smash a guess before the reveal.');
  updateScoreboard(payload.scoreboard);
  pixelDraw(payload.imageData, payload.pixelSize);
});

socket.on('tick', (payload) => {
  timerElement.textContent = payload.seconds;
  timerElement.classList.toggle('timer-critical', payload.seconds <= 5);
});

socket.on('round_won', (payload) => {
  setRoundMessage(`${payload.winner} hit it for ${payload.pointsAwarded} points. Answer: ${payload.answer}`, 'message-round-win');
  roundClue.textContent = payload.clue ? `Clue: ${payload.clue} | Answer: ${payload.answer}` : `Answer: ${payload.answer}`;
  roundClue.classList.remove('hidden');
  pixelDraw(payload.imageData, 0);
  updateScoreboard(payload.scoreboard);
});

socket.on('round_revealed', (payload) => {
  setRoundMessage(`No hit this round. Answer: ${payload.answer}`);
  updateScoreboard(payload.scoreboard);
});

socket.on('game_finished', (payload) => {
  if (payload.players.length > 0) {
    const topScore = payload.players[0].score;
    const topPlayers = payload.players.filter((player) => player.score === topScore);
    if (topPlayers.length > 1) {
      const names = topPlayers.map((player) => player.name).join(', ');
      setRoundMessage(`It's a tie! ${names} share the win with ${topScore} points.`, 'message-game-tie');
    } else {
      const winner = payload.players[0];
      setRoundMessage(`${winner.name} wins with ${winner.score} points!`, 'message-game-win');
    }
  } else {
    setRoundMessage('PixlPop complete!');
  }
  launchConfetti();
  updateScoreboard(payload.players);
});

socket.on('guess_result', (payload) => {
  setRoundMessage('Missed. Wait for the next reveal to fire again.');
  const guessed = String((payload && payload.guess) || lastSubmittedGuess || '').trim().slice(0, 60);
  showGuessPopup(guessed);
});

socket.on('error_message', (payload) => {
  setRoundMessage(payload.message);
  if (!joined) {
    alert(payload.message);
  }
});
