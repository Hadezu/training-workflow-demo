# Training Flow

Training Flow is a working sample for teams evaluating a SCORM 1.2 course player, resumable attempts and completion reporting. The original course teaches how to protect identifiers, handle duplicates and verify a CSV import. It uses synthetic examples throughout.

Open the course in a new tab, complete a lesson and save. Reload the dashboard and resume the same attempt. Submit the five-question quiz to see the server-confirmed result. Review your answers and the explanations from a completed attempt, then start a fresh attempt if you want to practise again. The dashboard exports a CSV and offers a clearly marked demo certificate for scores of 80% or higher. English and Polish are available.

[Try the live workflow](https://work.matiushkin.com/en/training) ·
[See the business case](https://work.matiushkin.com/en/projects/training-flow) ·
[Opis po polsku](https://work.matiushkin.com/projects/training-flow)

## See the learner result

![Training Flow dashboard showing a passed quiz, 100 out of 100, a CSV report, and a DEMO certificate](docs/views/result-en.png)

The dashboard shows the server-confirmed result of an anonymous attempt on the synthetic course. The learner can download the CSV report and open the certificate marked **DEMO**. [See the dashboard in Polish](docs/views/result-pl.png).

**Download attempt history (CSV)** exports up to 30 unexpired attempts from this browser, newest first. The file includes the course, version, status, score and UTC dates. In-progress attempts have blank score and completion fields.

## A similar workflow for your team

When employees, partners or suppliers need to follow the same procedure, a training portal can keep course materials, progress and completion reports together. This reference lets you inspect the learner journey before discussing a tailored implementation. Accounts, team assignments, existing courses, integrations and support are scoped for each project.

[Describe your training workflow](https://work.matiushkin.com/en/contact?service=internal-applications&example=projects%2Ftraining-flow): who needs the training, what material already exists, and what the coordinator needs to see. A short written description is enough to start the discussion.

## Run locally

Use Node.js 24 LTS and npm. The Cloudflare emulator runs the Worker and D1 on the local machine. The repository needs no Cloudflare account, credentials or paid services.

```sh
npm ci
npm run db:local
npm run dev
```

Open [English training](http://127.0.0.1:4204/en/training) or [Polish training](http://127.0.0.1:4204/training). Allow a same-origin course tab when clicking **Open course**. The SCORM ZIP is available on either dashboard. It contains a single original SCO and a manifest for import into a compatible SCORM 1.2 player.

## Verify

```sh
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

The unit suite exercises the Worker entry point and the real D1 SQL against SQLite. Playwright covers the same-origin SCO, save and resume, pass and fail, export, unconfirmed delivery and conflict recovery against the local Worker and D1. It also checks leaving and returning to the dashboard with a quiz submission in progress, and downloading the attempt history by keyboard in both languages after a download failure. The build generates local Worker types, type-checks and bundles the app. After building, set the environment variable `TRAINING_REFERENCE_BUILT=1` for `npm run test:e2e` to run the same suite against the bundled Worker over loopback HTTPS.

## How it works

- The React dashboard exposes the first-party SCORM 1.2 API using the pinned [scorm-again](https://github.com/jcputney/scorm-again) runtime. The SCO discovers it through its same-origin opener.
- The save queue sends a revision and operation ID to the Worker. The API validates the progress shape, grades the five answers, records completion and replays recent identical operations safely. A conflicting save returns HTTP 409. Completed attempts are immutable.
- The Worker gateway scopes anonymous attempts and exports to a browser cookie. The API accepts only the bundled course. Access expires at most 24 hours after creation, and scheduled cleanup removes expired active rows. The dashboard shows up to 30 recent attempts.
- The reference uses the same course, dashboard core and domain/API modules as the Work demo. The standalone shell and local Worker configuration are intentionally small.

This demonstration covers one original course and anonymous attempts. It does not include learner accounts, customer data, enterprise LMS administration, accredited certification or a load-capacity claim. The HTML certificate says DEMO and carries no professional qualification. The all-zero D1 identifier and numeric limiter namespaces are local placeholders.

The original course and application source are published for inspection as an engineering reference. Copyright © 2026 Ivan Matiushkin. All rights reserved. Browser runtime dependencies retain their separate notices under [public/licenses](public/licenses/).
