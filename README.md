# Daymark

Daymark is a calm, single-board planner for turning a busy day into a few manageable next steps. Add tasks with a due date, category, and priority, then search, filter, complete, or remove them.

## Features

- Create tasks with a title, optional description, due date, category, and priority.
- Browse all open tasks, today’s tasks, upcoming tasks, and completed tasks.
- Search by task title, category, or description and sort by due date.
- Complete and delete tasks, with live summary counts.
- Validate input in both the API and MongoDB schema; show actionable API and connectivity errors.
- Responsive layout down to 320 CSS pixels, keyboard shortcut (`N`) for a new task, accessible mobile filter names, and a task dialog that contains and restores keyboard focus.
- Run a seeded demo using a temporary in-memory MongoDB, or connect to a persistent local/Atlas database.

## Technology

- **MongoDB** and **Mongoose** for task storage and schema validation.
- **Express 5** on **Node.js** for the JSON API.
- **React 19** and **Vite** for the client.
- **Lucide React** for interface icons.

## Architecture

```text
React browser app
    │ /api (Vite development proxy)
    ▼
Express API ── Mongoose Task model ── MongoDB
```

The client uses `GET /api/tasks`, `POST /api/tasks`, `PATCH /api/tasks/:id`, and `DELETE /api/tasks/:id`. The server validates allowed fields before writing and maps malformed JSON, oversized request bodies (413), unsupported JSON charsets or encodings (415), Mongoose validation failures, invalid IDs, and missing records to explicit HTTP responses.

## Requirements

- Node.js 20.19+ (or 22.12+) and npm.
- For persistent use: a local MongoDB server or a MongoDB Atlas connection URI.

## Install

From the project directory:

```sh
npm run setup
```

This installs the React/Vite dependencies and the API/test dependencies.

On Windows, you can run `setup.bat` from File Explorer instead.

## Run the demo

```sh
npm run demo
```

Open [http://localhost:5173](http://localhost:5173). The demo starts the API with sample tasks in an in-memory MongoDB. Its data is temporary and is discarded when the process stops. The first run may download a MongoDB test binary.

On Windows, launch `start.bat` after setup to start the same seeded demo. Keep its console open while using the app; press `Ctrl+C` to stop it.

## Run with persistent MongoDB

1. Copy `server/.env.example` to `server/.env` (PowerShell: `Copy-Item server/.env.example server/.env`).
2. Set `MONGODB_URI` in `server/.env` to your local MongoDB URI or Atlas connection string. Keep credentials out of Git.
3. Start the frontend and API together:

   ```sh
   npm run dev
   ```

4. Open [http://localhost:5173](http://localhost:5173). The API listens on port `4000`; its health endpoint is `http://localhost:4000/api/health`.

## Validate

```sh
npm run lint
npm run build
npm run test:api
```

The API tests use an isolated in-memory MongoDB by default and exercise create, list, completion, deletion, invalid input, malformed IDs, and missing-record responses. The first run downloads a MongoDB test binary. To use an existing local MongoDB instead, point `MONGODB_TEST_URI` at a dedicated test database (the suite clears its task collection):

```powershell
$env:MONGODB_TEST_URI = 'mongodb://127.0.0.1:27017/daymark_test'
npm run test:api
Remove-Item Env:\MONGODB_TEST_URI
```

## Screenshot

![Daymark planner preview](./docs/daymark-preview.png)

## AI development experience

CodeZero was not used for any implementation work that I can verify. A prompt was entered in the extension, but I could not confirm that it was submitted or receive a response, so I am not attributing any design, code, or tests to CodeZero. The implementation and verification notes below should be updated only after CodeZero actually assists with those activities.

### CodeZero activities

- Not verified. No CodeZero-assisted development activities are claimed.

### Independent verification

- The API model, routes, and validation are covered by the API test suite.
- The frontend was exercised in a browser for task creation, search, today/upcoming/completed filters, completion, and deletion.
- Lint, production build, and the API dependency audit were run locally.
- The accessibility updates were statically reviewed, linted, and built; no rendered 320px viewport, screen-reader session, or automated WCAG scan was performed.

## Known limitations

- This is a single shared task board with no sign-in or per-user data isolation. Do not expose a persistent instance to untrusted users.
- Recurring tasks, reminders, pagination, and multi-device user accounts are not included.
- The in-memory demo is for exploration only; use a configured MongoDB URI for persistent data.
