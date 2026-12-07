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
from urllib.request import urlopen, urlretrieve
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
def load_pronunciation(source):
    match = re.search(r"^const HU_PRONUNCIATION = (.+);$", source, re.M)
    if not match:
        raise RuntimeError("Shared Hungarian pronunciation dictionary missing")
    rules = json.loads(match.group(1))
    boundary = "A-Za-z0-9_ÁÉÍÓÖŐÚÜŰáéíóöőúüű"
    compiled = re.compile("|".join(f"(?P<r{i}>(?<![{boundary}])(?:{p})(?![{boundary}]))" for i, (p, _) in enumerate(rules)), re.I)
    return compiled, rules

def speech_text(text, lang, pronunciation):
    if lang != "HU":
        return text
    pattern, rules = pronunciation
    return pattern.sub(lambda m: rules[int(m.lastgroup[1:])][1], text)

def model_card(model, revision):
    locale, name, quality = model.split("-")
    url = f"https://huggingface.co/rhasspy/piper-voices/raw/{revision}/{locale[:2]}/{locale}/{name}/{quality}/MODEL_CARD"
    with urlopen(url, timeout=60) as response:
        card = response.read().decode("utf-8")
    # Do not silently use older lessac-derived models.
    if "cc0" not in card.lower() or "rdh" not in card.lower() or "lessac" in card.lower():
        raise RuntimeError(f"Unverified model provenance for {model}; inspect {url}")
    return card

def download_model(model, revision, folder):
    locale, name, quality = model.split("-")
    base = f"https://huggingface.co/rhasspy/piper-voices/resolve/{revision}/{locale[:2]}/{locale}/{name}/{quality}/"
    for suffix in (".onnx", ".onnx.json"):
        urlretrieve(base + model + suffix, folder / (model + suffix))
    return folder / (model + ".onnx")

def schedule_text(course, lang):
    note = course.get("notes3", {}).get(lang, "")
    return ((note + "\n") if note else "") + "\n".join(" – ".join(row.split("|")) for row in course.get("schedule", "").split(";"))

def main():
    source = (ROOT / "index.html").read_text(encoding="utf-8")
    courses = json.loads(re.search(r'<script id="data" type="application/json">(.*?)</script>', source, re.S).group(1))
    pronunciation = load_pronunciation(source)
    definitions = {}
    for language in ("HU", "EN"):
        glossary = json.loads((ROOT / "data" / ("definitions-" + language.lower() + ".json")).read_text(encoding="utf-8"))
        entries = glossary["entries"]
        if not entries or any(not e.get("term") or not e.get("definition") for e in entries):
            raise RuntimeError("Empty or invalid glossary: " + language)
        definitions[language] = [e["term"] + ". " + e["definition"] for e in entries]
    for original, expected in [("3’ transzdukció", "három vessző transzdukció"), ("Search and capture", "szörcs end kepcsör"), ("LINE-1", "lájn egy"), ("Replacement, Reduction, Refinement", "riplészment, ridáksön, rifájnment"), ("Hershey–Chase", "Hörsi Cséz")]:
        if speech_text(original, "HU", pronunciation) != expected or speech_text(original, "EN", pronunciation) != original:
            raise RuntimeError("Pronunciation self-test failed: " + original)
    with urlopen("https://huggingface.co/api/models/rhasspy/piper-voices", timeout=60) as response:
        revision = json.load(response)["sha"]
    if not re.fullmatch(r"[a-f0-9]{40}", revision):
        raise RuntimeError("Cannot pin the model repository revision")
    manifest = {"schema": 1, "pronunciation_rules": len(pronunciation[1]), "glossary_entries": sum(len(v) for v in definitions.values()), "glossary_entries_by_language": {k: len(v) for k, v in definitions.items()}, "model_revision": revision, "voices": MODELS, "voice_names": VOICE_NAMES, "audio_processing": {"target_lufs": -18, "true_peak_dbtp": -2, "compression_ratio": 2}, "clips": {}}
    with tempfile.TemporaryDirectory() as temp:
        tmp = Path(temp)
        bank = tmp / "audio"
        bank.mkdir()
        for lang, model in MODELS.items():
            card = model_card(model, revision)
            (bank / f"{model}-MODEL_CARD.txt").write_text(card, encoding="utf-8")
            voice = PiperVoice.load(str(download_model(model, revision, tmp)))
            texts = dict.fromkeys([GREET[lang], *EXTRA[lang], *(r["a"] for c in courses if c["lang"] == lang for r in c["translations"][lang]), *(schedule_text(c, lang) for c in courses if c["lang"] == lang and c.get("schedule")), *definitions.get(lang, [])])
            folder = bank / lang
            folder.mkdir()
            manifest["clips"][lang] = {}
            for text in texts:
                spoken = speech_text(text, lang, pronunciation)
                key = hashlib.sha256((revision + "\n" + model + "\nnormalization-v1\n" + spoken).encode()).hexdigest()[:24]
                wav = tmp / "clip.wav"
                mp3 = folder / (key + ".mp3")
                previous = OUT / lang / mp3.name
                if previous.is_file() and previous.stat().st_size >= 1000:
                    shutil.copy2(previous, mp3)
                else:
                    with wave.open(str(wav), "wb") as file:
                        voice.synthesize_wav(spoken, file)
                    subprocess.run(["ffmpeg","-v","error","-y","-i",str(wav),"-af", "acompressor=threshold=0.125:ratio=2:attack=20:release=250,loudnorm=I=-18:LRA=7:TP=-2","-ar","44100","-ac","1","-codec:a","libmp3lame","-b:a","64k",str(mp3)],check=True)
                if mp3.stat().st_size < 1000:
                    raise RuntimeError("Empty clip")
                duration = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(mp3)], text=True).strip())
                if duration <= 0:
                    raise RuntimeError("Invalid audio duration")
                manifest["clips"][lang][text] = f"audio/{lang}/{key}.mp3"
            print(f"{lang}: {len(texts)} clips")
        (bank / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
        (bank / "manifest.js").write_text("window.BIOBEAVER_AUDIO="+json.dumps(manifest,ensure_ascii=False)+";\n", encoding="utf-8")
        for lang, clips in manifest["clips"].items():
            if GREET[lang] not in clips or not all((bank / Path(p).relative_to("audio")).is_file() for p in clips.values()):
                raise RuntimeError(f"Incomplete audio bank for {lang}")
        for language, texts in definitions.items():
            if not all(t in manifest["clips"][language] for t in texts):
                raise RuntimeError("Incomplete glossary audio bank: " + language)
        if OUT.exists():
            shutil.rmtree(OUT)
        shutil.copytree(bank, OUT)
    print("Audio bank complete.")
if __name__ == "__main__":
    main()

# Rebuild speech bank for updated German course requirements (December 2026).

# Rebuild German contact answer speech for the updated course contact address.
