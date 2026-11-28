
from fastapi import FastAPI, UploadFile, File, HTTPException
from faster_whisper import WhisperModel
from analyzer import analyze_transcription

import os
import shutil
import uuid
import av


app = FastAPI()

print("Loading Faster-Whisper model...")

model = WhisperModel(
    "base",
    device="cpu",
    compute_type="int8"
)

print("Whisper model loaded successfully!")


@app.get("/")
def home():
    return {
        "message": "Code2Explore Speech-to-Text API is running!"
    }


@app.post("/transcribe")
async def transcribe_audio(audio: UploadFile = File(...)):

    # Validate audio file
    if not audio.content_type or not (
        audio.content_type.startswith("audio/")
        or audio.content_type == "video/webm"
    ):
        raise HTTPException(
            status_code=400,
            detail="Please upload a valid audio file."
        )

    os.makedirs("temp", exist_ok=True)

    file_path = os.path.join(
        "temp",
        f"{uuid.uuid4()}.webm"
    )

    try:
        # Save uploaded audio temporarily
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(audio.file, buffer)

        # Get audio duration
        with av.open(file_path) as audio_container:
            duration_seconds = audio_container.duration / av.time_base

        # Transcribe audio using Whisper
        segments, info = model.transcribe(
            file_path,
            beam_size=5
        )

        segments = list(segments)

        transcript = " ".join(
            segment.text.strip()
            for segment in segments
        ).strip()

        # Analyze transcription
        analysis = analyze_transcription(transcript)

        # Calculate speaking speed
        total_words = analysis["total_words"]

        speaking_speed = 0

        if duration_seconds > 0:
            speaking_speed = round(
                total_words / (duration_seconds / 60),
                2
            )

        # Final response
        return {
            "success": True,

            "language": info.language,

            "language_probability": info.language_probability,

            "transcription": transcript,

            "analysis": {
                **analysis,
                "duration_seconds": round(duration_seconds, 2),
                "speaking_speed_wpm": speaking_speed
            }
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Transcription failed: {str(error)}"
        )

    finally:
        audio.file.close()

        if os.path.exists(file_path):
            os.remove(file_path)
