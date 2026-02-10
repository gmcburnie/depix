import base64
import binascii
import random
import re
import secrets
import string
import threading
import time
from difflib import SequenceMatcher
from dataclasses import dataclass, field
from typing import Dict, List, Optional

from flask import Flask, render_template, request
from flask_socketio import SocketIO, emit, join_room

app = Flask(__name__)
app.config["SECRET_KEY"] = "depix-secret"
socketio = SocketIO(app, cors_allowed_origins="*")

PIXEL_STEPS = [60, 45, 30, 20, 10, 0]
MAX_POINTS = 100
MAX_IMAGES_PER_GAME = 20
MAX_IMAGE_BYTES = 1024 * 1024
ALLOWED_IMAGE_TYPES = {"image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif"}
DATA_URL_RE = re.compile(r"^data:(?P<mime>image/[a-zA-Z0-9.+-]+);base64,(?P<data>.+)$")
AVATAR_IDS = {
    "cat",
    "dog",
    "fox",
    "frog",
    "panda",
    "monkey",
    "octopus",
    "dino",
    "trex",
    "robot",
    "alien",
    "monster",
}


@dataclass
class Player:
    sid: str
    name: str
    avatar: str
    score: int = 0
    guess_stage: int = -1


@dataclass
class GameRoom:
    code: str
    organiser_sid: str
    organiser_token: str
    password: str
    round_time: int
    images: List[Dict[str, str]]
    locked: bool = False
    players: Dict[str, Player] = field(default_factory=dict)
    current_round: int = -1
    stage_index: int = 0
    current_points: int = MAX_POINTS
    status: str = "lobby"
    round_active: bool = False
    answer_revealed: bool = False
    reveal_at: float = 0.0
    lock: threading.Lock = field(default_factory=threading.Lock)


rooms: Dict[str, GameRoom] = {}


def generate_room_code(length: int = 5) -> str:
    alphabet = string.ascii_uppercase + string.digits
    while True:
        code = "".join(random.choice(alphabet) for _ in range(length))
        if code not in rooms:
            return code


def normalize_guess(text: str) -> str:
    cleaned = "".join(ch.lower() if ch.isalnum() or ch.isspace() else " " for ch in text)
    return " ".join(cleaned.strip().split())


def is_correct_guess(guess: str, answer: str) -> bool:
    if not guess or not answer:
        return False
    if guess == answer:
        return True

    compact_guess = guess.replace(" ", "")
    compact_answer = answer.replace(" ", "")
    if compact_guess == compact_answer:
        return True

    if len(compact_answer) >= 6 and (compact_guess in compact_answer or compact_answer in compact_guess):
        return True

    ratio = SequenceMatcher(None, compact_guess, compact_answer).ratio()
    threshold = 0.9 if len(compact_answer) <= 5 else 0.82
    return ratio >= threshold


def serialize_players(room: GameRoom) -> List[Dict[str, str]]:
    return [
        {
            "name": player.name,
            "avatar": player.avatar,
            "score": player.score,
            "isOrganiser": player.sid == room.organiser_sid,
        }
        for player in room.players.values()
    ]


def validate_uploaded_images(raw_images) -> Optional[str]:
    if not isinstance(raw_images, list) or not raw_images:
        return "Upload at least one image."
    if len(raw_images) > MAX_IMAGES_PER_GAME:
        return f"Maximum {MAX_IMAGES_PER_GAME} images per room."

    for idx, image in enumerate(raw_images, start=1):
        if not isinstance(image, dict):
            return f"Image {idx} is invalid."
        answer = str(image.get("answer", "")).strip()
        if not answer:
            return f"Image {idx} is missing an answer."

        data_url = str(image.get("data", ""))
        match = DATA_URL_RE.match(data_url)
        if not match:
            return f"Image {idx} has an incompatible format. Use PNG, JPG, WEBP, or GIF."
        mime = match.group("mime").lower()
        if mime not in ALLOWED_IMAGE_TYPES:
            return f"Image {idx} has an incompatible format. Use PNG, JPG, WEBP, or GIF."

        try:
            raw = base64.b64decode(match.group("data"), validate=True)
        except (binascii.Error, ValueError):
            return f"Image {idx} could not be read."
        if len(raw) > MAX_IMAGE_BYTES:
            return f"Image {idx} is too large. Max size is 1MB."

    return None


def push_lobby_update(room: GameRoom) -> None:
    socketio.emit(
        "lobby_update",
        {
            "players": serialize_players(room),
            "locked": room.locked,
            "status": room.status,
        },
        room=room.code,
    )


def start_round(room: GameRoom) -> None:
    with room.lock:
        room.current_round += 1
        if room.current_round >= len(room.images):
            room.status = "finished"
            socketio.emit(
                "game_finished",
                {"players": sorted(serialize_players(room), key=lambda p: p["score"], reverse=True)},
                room=room.code,
            )
            return

        room.status = "in_game"
        room.round_active = True
        room.answer_revealed = False
        room.stage_index = 0
        room.current_points = MAX_POINTS
        room.reveal_at = time.time() + room.round_time
        for player in room.players.values():
            player.guess_stage = -1

    push_round_state(room)


def push_round_state(room: GameRoom) -> None:
    image = room.images[room.current_round]
    clue = str(image.get("clue", "")).strip()[:80]
    socketio.emit(
        "round_state",
        {
            "roundNumber": room.current_round + 1,
            "totalRounds": len(room.images),
            "pixelSize": PIXEL_STEPS[room.stage_index],
            "imageData": image["data"],
            "clue": clue,
            "points": room.current_points,
            "timeRemaining": room.round_time,
            "scoreboard": sorted(serialize_players(room), key=lambda p: p["score"], reverse=True),
        },
        room=room.code,
    )


def advance_stage(room: GameRoom) -> None:
    with room.lock:
        if not room.round_active:
            return

        if room.stage_index < len(PIXEL_STEPS) - 1:
            room.stage_index += 1
            room.current_points = max(10, MAX_POINTS - room.stage_index * 15)
            room.reveal_at = time.time() + room.round_time
            for player in room.players.values():
                player.guess_stage = -1
            push_round_state(room)
            return

        room.round_active = False
        room.answer_revealed = True
        image = room.images[room.current_round]

    socketio.emit(
        "round_revealed",
        {
            "answer": image["answer"],
            "scoreboard": sorted(serialize_players(room), key=lambda p: p["score"], reverse=True),
        },
        room=room.code,
    )
    socketio.sleep(6)
    start_round(room)


def round_timer_worker(room_code: str) -> None:
    while room_code in rooms:
        room = rooms[room_code]
        socketio.sleep(1)
        with room.lock:
            if not room.round_active:
                continue
            remaining = max(0, int(room.reveal_at - time.time()))
        socketio.emit("tick", {"seconds": remaining}, room=room.code)
        if remaining <= 0:
            advance_stage(room)


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/create")
def create():
    return render_template("create.html")


@app.route("/room/<code>")
def room(code: str):
    return render_template("room.html", room_code=code.upper())


@socketio.on("create_game")
def on_create_game(payload):
    images = payload.get("images", [])
    image_error = validate_uploaded_images(images)
    if image_error:
        emit("error_message", {"message": image_error})
        return

    code = generate_room_code()
    room = GameRoom(
        code=code,
        organiser_sid=request.sid,
        organiser_token=secrets.token_urlsafe(24),
        password=payload.get("password", ""),
        round_time=max(5, min(60, int(payload.get("roundTime", 20)))),
        images=images[:MAX_IMAGES_PER_GAME],
    )
    rooms[code] = room
    socketio.start_background_task(round_timer_worker, code)

    emit("game_created", {"roomCode": code, "organiserToken": room.organiser_token})


@socketio.on("join_room_event")
def on_join_room_event(payload):
    code = payload.get("roomCode", "").upper()
    room = rooms.get(code)
    if room is None:
        emit("error_message", {"message": "Room not found."})
        return

    password = payload.get("password", "")
    if room.password and room.password != password:
        emit("error_message", {"message": "Incorrect password."})
        return

    if room.locked and request.sid not in room.players:
        emit("error_message", {"message": "Game has already started."})
        return

    name = payload.get("name", "Player").strip()[:24] or "Player"
    avatar = str(payload.get("avatar", "robot")).strip().lower()
    if avatar not in AVATAR_IDS:
        avatar = "robot"

    organiser_token = payload.get("organiserToken", "")
    is_organiser = bool(organiser_token) and organiser_token == room.organiser_token
    if is_organiser:
        room.organiser_sid = request.sid

    room.players[request.sid] = Player(sid=request.sid, name=name, avatar=avatar)
    join_room(code)
    emit("joined_room", {"roomCode": code, "isOrganiser": is_organiser})
    push_lobby_update(room)


@socketio.on("start_game")
def on_start_game(payload):
    code = payload.get("roomCode", "").upper()
    room = rooms.get(code)
    organiser_token = payload.get("organiserToken", "")
    is_organiser = bool(room) and bool(organiser_token) and organiser_token == room.organiser_token
    if not room or not is_organiser:
        emit("error_message", {"message": "Only the organiser can start."})
        return

    room.organiser_sid = request.sid

    if len(room.players) < 1:
        emit("error_message", {"message": "Need at least one player."})
        return

    room.locked = True
    room.status = "in_game"
    push_lobby_update(room)
    start_round(room)


@socketio.on("submit_guess")
def on_submit_guess(payload):
    code = payload.get("roomCode", "").upper()
    room = rooms.get(code)
    if not room:
        return

    with room.lock:
        if not room.round_active:
            return
        player = room.players.get(request.sid)
        if player is None:
            return
        if player.guess_stage == room.stage_index:
            emit("error_message", {"message": "You already guessed this reveal."})
            return

        player.guess_stage = room.stage_index
        guess = normalize_guess(payload.get("guess", ""))
        answer = normalize_guess(room.images[room.current_round]["answer"])

        if is_correct_guess(guess, answer):
            points_awarded = room.current_points
            player.score += points_awarded
            room.round_active = False
            socketio.emit(
                "round_won",
                {
                    "winner": player.name,
                    "answer": room.images[room.current_round]["answer"],
                    "clue": str(room.images[room.current_round].get("clue", "")).strip()[:80],
                    "pointsAwarded": points_awarded,
                    "imageData": room.images[room.current_round]["data"],
                    "scoreboard": sorted(serialize_players(room), key=lambda p: p["score"], reverse=True),
                },
                room=room.code,
            )
            should_advance = True
        else:
            emit("guess_result", {"correct": False, "guess": str(payload.get("guess", "")).strip()[:60]})
            should_advance = False

    if should_advance:
        socketio.sleep(6)
        start_round(room)


@socketio.on("disconnect")
def on_disconnect():
    for room in rooms.values():
        if request.sid in room.players:
            del room.players[request.sid]
            push_lobby_update(room)


if __name__ == "__main__":
    socketio.run(app, host="0.0.0.0", port=5000, debug=True)
