# Depix Party

A Flask + Socket.IO multiplayer game where players guess a progressively unpixelated image.

## Features
- Create rooms with up to 10 custom image rounds.
- Optional room password.
- Lobby with player names + avatars before game start.
- Organiser-only game start, room locks when game starts.
- Progressive reveal every N seconds (default 20s).
- One guess per reveal step per player.
- Points drop as the image gets clearer.
- End-of-round reveal and live scoreboard.

## Run locally
```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

Open `http://localhost:5000`.

## Deploy to Fly.io
This app currently keeps room/game state in memory, so run a single Fly machine.

```bash
fly auth login
fly apps create depix # skip if app already exists
fly deploy
fly scale count 1
fly status
fly logs
```
