# Scribble

An ad-free colouring book for iPad and Apple Pencil. Installs to the Home Screen and works offline. Drawings stay on the device.

- `npm install`, then `npm run dev` to work on it
- `npm test` and `npm run build` to check it
- Every push to `main` publishes to GitHub Pages. Raise the version first: `npm version patch --no-git-tag-version`

## Where things are

- `src/library.js`: the Home and Library screens, folders and importing.
- `src/style.css`: every colour, size and timing, set once at the top.
- `src/ui.js`: the small animations.
- `src/regions.js`: finds the shapes on a page, run in the background.
- `src/store.js`: what is saved on the device.
- `src/pages.js`: the colouring pages. Add one to `list` to make it appear.
- `src/brushes.js`: every brush is one line of settings. Copy a line to add a brush.
- `src/blend.js`: the Blend tool (Soften and Smudge).
- `src/app.js`: drawing, regions, undo, saving.
- `src/pwa.ts`: version, updates, sharing.
- `icon.svg`: the icon. Run `npm run icons` after changing it.
