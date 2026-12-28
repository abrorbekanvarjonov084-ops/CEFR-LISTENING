# CEFR Listening Player

A small browser based English listening practice player. It uses the browser's built in speech synthesis, so no audio files or API keys are needed.

## Run locally

Open `index.html` in a modern browser. Chrome and Edge usually provide the broadest choice of English voices. Speech voice quality depends on the voices installed in the browser and operating system.

## Publish with GitHub Pages

1. Upload `index.html`, `scripts.js`, and `style.css` to the root of a GitHub repository.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then select the branch containing the files and the `/ (root)` folder.
4. Save and open the Pages URL shown on that screen.

Keep the filenames exactly as shown, including lowercase letters. GitHub Pages is case sensitive. The page uses relative asset paths, so it also works when the repository is published under a project URL.

## Script markers

- `[PAUSE: 5]` adds five seconds of silence.
- `[REPEAT]` repeats the previous text block once.
