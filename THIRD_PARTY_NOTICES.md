# Third-party notices and licence review

The project-specific rights notice does not change any third-party licence. This is a preliminary inventory, not a completed licence audit.

| Component | Source and licence notes |
| --- | --- |
| Piper TTS (audio build tooling) | [OHF-Voice/piper1-gpl](https://github.com/OHF-Voice/piper1-gpl), GPL-3.0-or-later. The Python audio-generation script imports this dependency. Assess any applicable copyleft obligations separately before distributing that tooling or a combined work. No restriction in this repository overrides the GPL. |
| FFmpeg (audio processing) | [FFmpeg legal information](https://ffmpeg.org/legal.html). Licence depends on build configuration and enabled components. The workflow installs external executables; any redistribution must respect the applicable terms. |
| Pillow (icon export tooling) | [Pillow licence](https://github.com/python-pillow/Pillow/blob/main/LICENSE). External build dependency; preserve applicable notices if redistributed. |
| Piper voice models | [Model repository](https://huggingface.co/rhasspy/piper-voices). The build uses hu_HU-imre-medium, en_US-joe-medium and de_DE-thorsten-medium; refer to the specific model revision and MODEL_CARD files in audio/ for provenance. |
| Browser speech synthesis | Provided by the user's browser or operating system; its voices and associated services are not licensed by this project. |
| University branding and supplied teaching materials | Ownership and permissions must be confirmed with the respective rights holders. |

The model cards previously inspected identify CC0 recording datasets and an rdh CC0 base. Dataset licensing is not automatically a grant over model weights or a declaration of copyright ownership of generated audio. See [Piper voice licensing](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/LICENSING.md). Preserve model cards and revision information, and assess applicable rights before further redistribution or commercial use.

The web app plays generated speech files or uses browser speech synthesis; the Piper engine is used in the build workflow, not shipped as a browser runtime by design. Any external components or assets not listed here retain their original terms. No project notice claims ownership of them.

For the definitive release, inventory exact dependency versions, notices, input content permissions, AI-assisted artwork provenance and contributor rights.
