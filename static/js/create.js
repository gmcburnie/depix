const socket = io();
const imageList = document.getElementById('image-list');
const statusText = document.getElementById('create-status');
const MAX_IMAGES = 20;
const MAX_IMAGE_BYTES = 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);
let imageCount = 0;

function isAllowedFormat(file) {
  if (ALLOWED_TYPES.has(file.type)) {
    return true;
  }
  const lower = file.name.toLowerCase();
  return lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp') || lower.endsWith('.gif');
}

function validateFile(file) {
  if (!isAllowedFormat(file)) {
    return 'Incompatible image format. Use PNG, JPG, WEBP, or GIF.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Image too large. Max size is 1MB per image.';
  }
  return '';
}

function addImageRow() {
  if (imageCount >= MAX_IMAGES) {
    statusText.textContent = `Maximum ${MAX_IMAGES} images per room.`;
    return;
  }
  imageCount += 1;
  const row = document.createElement('div');
  row.className = 'image-row';
  row.innerHTML = `
    <label>Image ${imageCount}<input type="file" accept=".png,.jpg,.jpeg,.webp,.gif,image/png,image/jpeg,image/webp,image/gif" class="image-file" required /></label>
    <label>Clue / Theme<input type="text" class="image-clue" maxlength="80" placeholder="Optional clue" /></label>
    <label>Answer<input type="text" class="image-answer" required maxlength="60" /></label>
  `;
  const fileInput = row.querySelector('.image-file');
  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (!file) {
      return;
    }
    const warning = validateFile(file);
    if (warning) {
      statusText.textContent = warning;
      fileInput.value = '';
      return;
    }
    statusText.textContent = '';
  });
  imageList.appendChild(row);
}

async function toDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

document.getElementById('add-image').addEventListener('click', addImageRow);
document.getElementById('create-game-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const rows = Array.from(document.querySelectorAll('.image-row'));
  if (rows.length === 0) {
    statusText.textContent = 'Add at least one image.';
    return;
  }
  if (rows.length > MAX_IMAGES) {
    statusText.textContent = `Maximum ${MAX_IMAGES} images per room.`;
    return;
  }

  const images = [];
  for (const row of rows) {
    const fileInput = row.querySelector('.image-file');
    const clueInput = row.querySelector('.image-clue');
    const answerInput = row.querySelector('.image-answer');
    const file = fileInput.files[0];
    const clue = clueInput.value.trim();
    const answer = answerInput.value.trim();
    if (!file || !answer) {
      statusText.textContent = 'Every image needs file + answer.';
      return;
    }
    const warning = validateFile(file);
    if (warning) {
      statusText.textContent = warning;
      return;
    }
    images.push({ data: await toDataUrl(file), clue, answer });
  }

  socket.emit('create_game', {
    password: document.getElementById('password').value,
    roundTime: Number(document.getElementById('round-time').value),
    images,
  });
});

socket.on('game_created', (payload) => {
  sessionStorage.setItem(`organiserToken:${payload.roomCode}`, payload.organiserToken);
  window.location.href = `/room/${payload.roomCode}`;
});

socket.on('error_message', (payload) => {
  statusText.textContent = payload.message;
});

addImageRow();
