# BioBeaver · MdBio

Mobile-friendly student information assistant for the Department of Medical Biology, University of Szeged.

**Status:** v0.6 test version, 2026/27 autumn semester. Hungarian, English and German interfaces. Eight course entries. Rule-based, not generative AI. Course rules and uncertain dates must be checked against the official CooSpace/Neptun announcements before student-wide release.

## Publishing

In repository Settings → Pages, select Deploy from a branch, `main`, `/ (root)`, then Save. Expected URL: https://dober-womann.github.io/BioBeaver/ . The page is public when enabled; no student login is needed.

## Maintenance / Frissítés

The current standalone `index.html` embeds the course data, translations, images and application code. For now, changes are committed to this file (no change to the website URL). Keep course/program variants separate; record the academic year, source document and verification status. Review the three language versions and calculator thresholds together. Do not invent missing rules. Check mobile input, answers and calculations before publishing. GitHub history preserves previous versions.

A separate editable data file and an authenticated staff editor are planned, not implemented in this release. Do not publish student records or private documents to this public repository.

Official course requirements and announcements take precedence over this assistant. Contact: office.mdbio@med.u-szeged.hu.
