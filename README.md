# NoteTaker

Live speech-to-text lecture notes. Speak into your mic, stop when done, get a markdown note.

## Setup

```bash
cd notetaker-ai
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

You also need [ffmpeg](https://ffmpeg.org/) (`brew install ffmpeg` on Mac).

On macOS, allow microphone access for Terminal (or the app that runs Python) when prompted:
**System Settings → Privacy & Security → Microphone**.

## Run

```bash
source venv/bin/activate
python3 app.py
```

## How to use

1. Click **Start listening**.
2. Speak (lecture, voice note, meeting…).
3. Click **Stop & create note**.
4. Read the transcript, then open the saved note or show it in Finder.

Notes save to `~/Documents/NoteTaker` by default. Use **Change** to pick another folder (for example your Obsidian vault).

The first run may take longer while the speech model downloads.
