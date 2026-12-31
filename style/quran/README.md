# The Qur'an text

`uthmani.txt` and `simple-clean.txt` are the Tanzil Quran Text, exactly as https://tanzil.net gives it (Uthmani 1.1 and Simple Clean, CC BY 3.0, notice kept at the end of each file). `suras.json` holds the names from Tanzil's metadata. Updates: https://tanzil.net/updates/

- **Never edit these files.** `studio/quran.mjs` compares their fingerprint each time and renders nothing if one character changed.
- All 6236 ayat of `uthmani.txt` were compared with the Uthmani text of quran.com: the same, sign for sign (apart from the basmala written before a sura and the ۞ that marks a quarter).
- `simple-clean.txt` is only used to find which ayah is recited. What is shown always comes from `uthmani.txt`.
- The font on screen is Amiri Quran, which has every sign of the text.
