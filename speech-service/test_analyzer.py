
from analyzer import analyze_transcription

sample_text = """
Hello, um, my name is Parth.
I am actually learning software development.
I want to become a good software software engineer.
"""

result = analyze_transcription(sample_text)

print("\n===== SPEECH ANALYSIS REPORT =====")

print("Total Words:", result["total_words"])

print("Filler Words:", result["filler_words"])

print("Total Fillers:", result["total_fillers"])

print("Repeated Words:", result["repeated_words"])

print("Total Repetitions:", result["total_repetitions"])
