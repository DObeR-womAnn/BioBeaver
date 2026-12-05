#!/usr/bin/env python3
"""Build a static MP3 speech bank from the public course data. No student input."""
import hashlib
import json
import re
import shutil
import subprocess
import sys
import tempfile
import wave
from pathlib import Path
from urllib.request import urlopen
from piper import PiperVoice

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "audio"
MODELS = {"HU": "hu_HU-imre-medium", "EN": "en_US-joe-medium", "DE": "de_DE-thorsten-medium"}
# Public-facing character name, independent of the underlying speech model.
VOICE_NAMES = {"HU": "BioBenny", "EN": "BioBenny", "DE": "BioBenny"}
GREET = {
    "HU": "Szia! Benny vagyok, az Orvosi Biológiai Intézet biológus hódja! Miben segíthetek?",
    "EN": "Hi! I'm Benny, your friendly biology beaver! How can I help you?",
    "DE": "Hallo! Ich bin Benny, dein freundlicher Biologie-Biber! Wie kann ich dir helfen?",
}
EXTRA = {
    "HU": ["Miben segíthetek a tantárggyal kapcsolatban?", "Nincs ellenőrzött válasz ehhez a kérdéshez. Kérjük, nézd meg a CooSpace-t, vagy keresd az intézetet."],
    "EN": ["How can I help with this course?", "No verified matching answer in this course. Please consult CooSpace or the department office."],
    "DE": ["Wie kann ich Ihnen zum Kurs helfen?", "Keine bestätigte Antwort zu dieser Frage. Bitte CooSpace oder das Institut kontaktieren."],
}
def speech_text(text, lang):
    if lang == "HU":
        text = re.sub("BioBeaver", "Bájobíver", text, flags=re.I)
        text = re.sub("CooSpace", "kúszpész", text, flags=re.I)
    return text

def model_card(model):
    locale, name, quality = model.split("-")
    url = f"https://huggingface.co/rhasspy/piper-voices/raw/main/{locale[:2]}/{locale}/{name}/{quality}/MODEL_CARD"
    with urlopen(url, timeout=60) as response:
        card = response.read().decode("utf-8")
    # Do not silently use older lessac-derived models.
    if "cc0" not in card.lower() or "rdh" not in card.lower() or "lessac" in card.lower():
        raise RuntimeError(f"Unverified model provenance for {model}; inspect {url}")
    return card

def main():
    source = (ROOT / "index.html").read_text(encoding="utf-8")
    courses = json.loads(re.search(r'<script id="data" type="application/json">(.*?)</script>', source, re.S).group(1))
    manifest = {"schema": 1, "voices": MODELS, "voice_names": VOICE_NAMES, "audio_processing": {"target_lufs": -18, "true_peak_dbtp": -2, "compression_ratio": 2}, "clips": {}}
    with tempfile.TemporaryDirectory() as temp:
        tmp = Path(temp)
        bank = tmp / "audio"
        bank.mkdir()
        for lang, model in MODELS.items():
            card = model_card(model)
            (bank / f"{model}-MODEL_CARD.txt").write_text(card, encoding="utf-8")
            subprocess.run([sys.executable, "-m", "piper.download_voices", "--data-dir", str(tmp), model], check=True)
            voice = PiperVoice.load(str(tmp / (model + ".onnx")))
            texts = dict.fromkeys([GREET[lang], *EXTRA[lang], *(r["a"] for c in courses if c["lang"] == lang for r in c["translations"][lang])])
            folder = bank / lang
            folder.mkdir()
            manifest["clips"][lang] = {}
            for text in texts:
                spoken = speech_text(text, lang)
                key = hashlib.sha256((model + "\n" + spoken).encode()).hexdigest()[:24]
                wav = tmp / "clip.wav"
                mp3 = folder / (key + ".mp3")
                with wave.open(str(wav), "wb") as file:
                    voice.synthesize_wav(spoken, file)
                subprocess.run(["ffmpeg","-v","error","-y","-i",str(wav),"-af", "acompressor=threshold=0.125:ratio=2:attack=20:release=250,loudnorm=I=-18:LRA=7:TP=-2","-ar","44100","-ac","1","-codec:a","libmp3lame","-b:a","64k",str(mp3)],check=True)
                if mp3.stat().st_size < 1000:
                    raise RuntimeError("Empty clip")
                manifest["clips"][lang][text] = f"audio/{lang}/{key}.mp3"
            print(f"{lang}: {len(texts)} clips")
        (bank / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
        (bank / "manifest.js").write_text("window.BIOBEAVER_AUDIO="+json.dumps(manifest,ensure_ascii=False)+";\n", encoding="utf-8")
        if OUT.exists():
            shutil.rmtree(OUT)
        shutil.copytree(bank, OUT)
    print("Audio bank complete.")
if __name__ == "__main__":
    main()
