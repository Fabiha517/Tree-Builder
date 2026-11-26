# Family tree

A simple website for building a family tree. React (Vite) frontend, Express backend.
The tree is saved on the server in `server/data/tree.json`.

## Run it

You need Node.js 18 or newer.

```
npm run setup     # installs everything (once)
npm run dev       # starts server (4000) and client (5173)
```

Open http://localhost:5173

## Run it as one server

```
npm run build
npm start         # http://localhost:4000 serves the site and the API
```

## How it works

- `client/src/App.jsx`: wires everything together (small).
- `client/src/components/`: reusable pieces (Button, Field, Dialog, Toast, Header, PersonCard, Connectors, TreeCanvas, ActionPanel, ZoomControls).
- `client/src/screens/`: Landing and StartScreen.
- `client/src/hooks/`: useTree (load, autosave, undo), usePanZoom, useToast.
- `client/src/lib/`: treeOps (add, remove, move) and personActions (which dialog each button opens).
- `client/src/layout.js`: automatic layout. Dragged cards keep an offset on top of it, and "Tidy layout" clears the offsets.
- `client/src/strings.js`: all text, ready for another language later.
- `server/index.js`: `GET /api/tree` and `PUT /api/tree`, saving to a JSON file.

## What this version does not have yet

Accounts, sharing and permissions, photos, Urdu, and a real database. The server stores one tree
in a file, so right now there is one tree per server. Next steps are to replace the file with
PostgreSQL and add users, then sharing with edit permissions per branch.
