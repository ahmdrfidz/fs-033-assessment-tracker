# Assessment Tracker (FS-033)

This local prototype follows an assessment from the moment a task is assigned until its submission link is recorded. The workspace has four fictional participants and is operated by one person during the demo.

## Run locally

With Node.js 24 installed, run these commands from the folder containing `package.json`.

```sh
npm ci
npm start
```

Open <http://127.0.0.1:3000>. The first run starts with an empty assignment list and creates `data/assessments.sqlite` for later visits. Stop the server before running `npm run demo` on the same port. Demo mode uses a separate database with one assignment in each status.

Set `PORT` to use another port or `ASSESSMENT_DB` to use a different SQLite file. The server accepts connections from the local machine.

## Deploy to Vercel

1. Run `npx vercel login` and `npx vercel link` from this folder to select the project. You can also import the GitHub repository from the Vercel dashboard. The repo's `vercel.json` configures the Vite build and API routes.
2. Connect a [private Vercel Blob store](https://vercel.com/docs/vercel-blob/private-storage) to the project. From a linked workspace, run `npx vercel blob create-store fs-033-assessment-tracker-db --access private --environment production --yes` to create one. Vercel adds `BLOB_READ_WRITE_TOKEN` to the selected environment.
3. Run `npx vercel deploy --prod` to build and publish the site. Check that you can create an assignment, save a submission link, and reload the page.

The deployed API saves the SQLite database in the private Blob store. A new store starts with four fictional assignees and an empty assignment list. Everyone who can access the deployment shares its workspace, so use fictional data in a public demo.

## How it works

- `frontend/` contains the React screens and forms. Vite creates the browser bundle during startup.
- `backend/` contains the Node.js HTTP server, SQLite store, and automated tests. A single server delivers the frontend and handles the API.
- The browser and API share the rules for titles and submission URLs. The server also checks assignment and assignee IDs against SQLite.
- A task becomes **Submitted** as soon as it has a saved link. Changing the link updates the submission time. Saving the same link again keeps the original time.

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/assignees` | Load the fictional participants |
| GET | `/api/assignments` | Read assignments with their current links |
| POST | `/api/assignments` | Create an assignment from `title` and `assigneeId` |
| PUT | `/api/assignments/:id/submission` | Save or replace the `submissionUrl` |

## Demo

1. Start with an empty workspace and open **Assign task**. Submit the form with the title blank to show the validation, then enter **Check keyboard navigation**, select **Avery Vale**, and save.
2. On the new assignment, select **Record link**. Try `example.com/demo`, then provide the complete URL `https://example.com/submissions/fs033` and save it.
3. Reload the page. The assignment should still show **Submitted**, and **Open submission** should point to the saved link. Use **Edit link** to demonstrate a correction.

Run `npm test` to check input rejection, the demo records, link edits, and persistence after a server restart.

[Product requirements](PRD.md) · [FS-033 task brief](https://storage.googleapis.com/crearemind-media-prod/intern-task-images/tasks/FS-033_mxhqekbu_55.webp)
