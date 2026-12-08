# Freehand memory map

A standalone Electron and React prototype. It does not start the Freehand server or contact a model.

Use Node 22.13+ and run these commands in the frontend directory.

```sh
npm ci
npm start
```

For browser development use `npm run dev`. The browser and Electron have separate IndexedDB stores.
Use the same browser profile and port to see previous browser edits.

See the [frontend style guide](STYLES.md) for the palette, typography, components and motion.

## Explore

Press **I** or click the bottom-left **i** button to show or hide search, view options, gestures and zoom controls.

- Click a group to move closer. Click a card to read it. Drag to pan, scroll to zoom, or pinch on a trackpad.
- Zoom stops at the card view. The note or image nearest the center expands as you pan.
- Escape moves up one level. Home fits the whole map. Alt + Left and Alt + Right move through visited groups.
- Press Command + K or Control + K to search. Outline lists the current group's contents.
- Choose **New node** to add a group, a text note or a local image. Location selects the parent.
- Right-click a label, use the group menu or open a card to edit or delete it. Deleting a group removes its
  descendants. Undo is available for eight seconds or until the next edit.

The six sample groups contain deterministic mock notes and images. Each dot represents one note or image.
Zooming reveals its card at the same position. The app stores edits locally. Clearing site data removes edits.
No data is synchronized.

## Checks

`npm test` exercises the hierarchy and camera math. `npm run test:browser` builds the app and drives a temporary
Chrome profile. It needs Google Chrome installed and uses no model credentials.
