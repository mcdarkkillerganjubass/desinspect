# IBM Plex Mono

IBM Plex Mono is bundled unmodified from the official [Google Fonts repository](https://github.com/google/fonts/tree/main/ofl/ibmplexmono).

- Files: `IBMPlexMono-Regular.ttf` (400), `IBMPlexMono-Medium.ttf` (500), `IBMPlexMono-Bold.ttf` (700).
- License: SIL Open Font License 1.1, bundled in `IBMPlexMono-OFL.txt`.
- Includes Latin and Cyrillic. Replaces Inter and Google Sans Code throughout the interface, tables, values, overlays and tooltips.
- Loaded through the extension service worker as “Design Inspect IBM Plex Mono” to isolate it from website fonts and font policies. No runtime network requests.
- Existing sizes, weights and line heights remain in the semantic typography tokens.

# IBM Plex Serif

IBM Plex Serif Regular and Medium are bundled unmodified from the official [Google Fonts repository](https://github.com/google/fonts/tree/main/ofl/ibmplexserif).

- Files: `IBMPlexSerif-Regular.ttf` (400) for note card headings; `IBMPlexSerif-Medium.ttf` (500) for headings.
- License: SIL Open Font License 1.1, bundled in `IBMPlexSerif-OFL.txt`.
- Includes Latin and Cyrillic. Replaces Bitter in all headings, settings and note controls.
- Loaded through the worker as the isolated “Design Inspect IBM Plex Serif” family.
- Existing font sizes and line heights are preserved. Headings retain 16px / weight 500; note card headings use 14px / weight 400. Section headings use live text for localization.

# IBM Plex Sans

IBM Plex Sans Variable is bundled unmodified from the official [Google Fonts repository](https://github.com/google/fonts/tree/main/ofl/ibmplexsans) as `IBMPlexSans.ttf`, with its SIL Open Font License in `IBMPlexSans-OFL.txt`. It includes Latin and Cyrillic.

- Loaded through the worker as “Design Inspect IBM Plex Sans”.
- Buttons and settings controls use Regular (400), 14px / 20px. Section headings retain IBM Plex Serif; property names and values retain IBM Plex Mono.
