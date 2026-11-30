# TRANSFORM — Fitness Tracker

TRANSFORM is a mobile-first, installable fitness, nutrition, and progress tracker. The Obsidian Gold redesign is being developed on `design/obsidian-gold-preview`; keep this branch separate from `main` until the preview is reviewed and deployment is explicitly approved.

## Features

- Home dashboard and six main screens: Home, Workout, Weight, Nutrition, History, and Settings
- Weight entries, goal progress, and a trend chart
- Beginner workout checklist and completed-session history
- Meal, nutrition, and water logging
- Optional online food-photo analysis through a configured Worker, with an explicit consent step
- Optional on-device food identification and offline nutrition reference
- Record editing, Archive, Trash, Recovery, restore, and configurable Trash retention
- JSON backup export/import and a text history report
- Installable PWA with an offline app shell

## Local-first storage

The app stores tracker data in browser local storage under `transformTrackerV1`. The app can be used without shared sync: records remain on the current browser/device until the user configures a shared Worker endpoint. Export a JSON backup before clearing browser data, changing devices, or testing recovery workflows.

The service worker supports offline app-shell caching. Offline availability of external AI services is not guaranteed; the on-device food classifier requires its model to be available locally.

## Optional shared sync

Shared sync is conditional; it is **not proof that a live backend is deployed or reachable**.

To enable it, open **Settings → Food scanner connection** and enter:
1. The HTTPS URL of the TRANSFORM-compatible Cloudflare Worker endpoint.
2. The private access code configured for that Worker.

The app stores these settings in local storage on that device. The endpoint is used for both online food-photo analysis and shared record sync. The browser sends the access code in the `X-Transform-Passcode` request header.

When configured and online, the app sends a `POST` request with `action: "sync"` and the current data snapshot. A successful sync response must include a `data` object. The app only replaces its local snapshot and clears its pending sync marker when no newer local edit was made while that request was in flight. If the request fails or the device is offline, the app keeps the local data and pending sync marker so it can retry. Sync is attempted after saves and on app load, focus/pageshow, reconnect, return to a visible tab, and periodically while the app is open.

The sync code is client-side. The Worker must independently enforce access control, validate input, preserve all supported record collections (including Archive, Trash, Recovery, deletion/restoration markers, settings, and water logs), and safely merge concurrent updates. **Do not assume server-side encryption, account authentication, conflict-free multi-device merging, or successful live sync from the presence of this client code alone.** Verify those properties against the actual Worker implementation and a live test before relying on shared storage.

This repository's app code does not by itself provision the Worker, its secret, or its storage. Keep Worker secrets out of source control. Do not put real user data or access codes into preview fixtures, screenshots, commits, or issue reports.

## Privacy and food-photo processing

- Tracker records and the Worker URL/access code are stored in browser local storage on the device.
- When shared sync is enabled, tracker snapshots are sent to the configured Worker endpoint.
- Online food-photo analysis sends the selected photo (converted to JPEG) and optional note to the configured endpoint. The app asks for consent before enabling the online analysis action.
- Offline food identification runs on-device when its model is available. Food identification and nutrition values are estimates; review and correct them before saving.
- Anyone with access to the unlocked device/browser profile may be able to access local data. Use a trusted device and protect any Worker access code.

## Run locally

Open `index.html` in a browser. Service-worker/offline installation requires HTTPS or localhost. For browser automation, install the Playwright dependency used by the repository's smoke tests and run the relevant test script from the project root.

## iPhone preview and validation

The repository's iPhone preview workflow checks the six main screens at narrow phone widths, navigation, chart rendering, and record Archive/Trash/Recovery interactions. Preview screenshots are generated as CI artifacts; they are test fixtures, not real user records.

Review the latest workflow run and its artifact before accepting visual changes. A passing GitHub Actions run does not verify the separate Cloudflare Workers Builds result or a live sync endpoint.

## Cloudflare Worker build inspection

Cloudflare Workers Builds check runs link to a Cloudflare build and Worker. The authoritative build output is in the Cloudflare dashboard:

1. Open **Workers & Pages** and select the connected Worker.
2. Open **Deployments → View Build History**.
3. Open the build matching the Git commit and inspect its build/deploy logs and outcome.
4. Confirm the branch, repository, root directory, build command, deploy command, and preview/production trigger configuration.
5. For a redesign-branch test, confirm it is configured as a preview build and cannot promote a production deployment.

Cloudflare retains build history and logs for a limited period (currently documented as 90 days). Do not retry, change build settings, connect integrations, or deploy to production as part of a read-only inspection.

## Publish and install

Do not merge this redesign branch or deploy it to production until the final iPhone preview has been reviewed and the user has explicitly approved deployment. Production branch settings and services must remain untouched during preview work.

For an already-approved production release, follow the repository's actual hosting configuration rather than assuming GitHub Pages or Cloudflare is configured.

## Data safety checklist

- Keep changes small and reviewable on `design/obsidian-gold-preview`.
- Preserve the `transformTrackerV1` storage key and existing record fields unless a backward-compatible migration is reviewed and tested.
- Do not clear, overwrite, or migrate real user data during visual or sync tests.
- Use synthetic fixtures for automated tests.
- Test backup export/import and Archive/Trash/Recovery restoration.
- Test offline edits, reconnect, simultaneous edits, and server-side merge behavior against a non-production test endpoint before relying on shared sync.
- Never merge, deploy, delete user data, or run destructive migrations without explicit approval.

## Accessibility and safety

Use large touch targets and test at iPhone widths. The starter workout is general information, not medical advice or a physical-therapy program. Users should skip movements they cannot perform safely and independently.
