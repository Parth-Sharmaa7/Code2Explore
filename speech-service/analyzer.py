
import re

# Common filler words
FILLER_WORDS = [
    "um",
    "uh",
    "umm",
    "uhh",
    "like",
    "actually",
    "basically",
    "you know",
    "i mean"
]


def analyze_transcription(transcription):

    # Convert text to lowercase
    text = transcription.lower().strip()

    # Extract words
    words = re.findall(r"\b[\w']+\b", text)

    total_words = len(words)

    # Count filler words
    filler_count = {}

    for filler in FILLER_WORDS:
        pattern = r"\b" + re.escape(filler) + r"\b"

        count = len(re.findall(pattern, text))

        if count > 0:
            filler_count[filler] = count

    # Detect consecutive repeated words
    repeated_words = []

    for i in range(len(words) - 1):

        if words[i] == words[i + 1]:
            repeated_words.append(words[i])

    return {
        "total_words": total_words,
        "filler_words": filler_count,
        "total_fillers": sum(filler_count.values()),
        "repeated_words": repeated_words,
        "total_repetitions": len(repeated_words)
    }
