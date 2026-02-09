const socket = io();
const imageList = document.getElementById('image-list');
const statusText = document.getElementById('create-status');
let imageCount = 0;

function addImageRow() {
  if (imageCount >= 10) {
    return;
  }
  imageCount += 1;
  const row = document.createElement('div');
  row.className = 'image-row';
  row.innerHTML = `
    <label>Image ${imageCount}<input type="file" accept="image/*" class="image-file" required /></label>
    <label>Answer<input type="text" class="image-answer" required maxlength="60" /></label>
  `;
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

  const images = [];
  for (const row of rows) {
    const fileInput = row.querySelector('.image-file');
    const answerInput = row.querySelector('.image-answer');
    const file = fileInput.files[0];
    const answer = answerInput.value.trim();
    if (!file || !answer) {
      statusText.textContent = 'Every image needs a file and answer.';
      return;
    }
    images.push({ data: await toDataUrl(file), answer });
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
