# Oaken Archive

A small, friends-only hall of fame for Oaken Tower builds. It keeps one reigning champion for each of seven record books—Days 10 through 15 and Endless—while preserving every other submission as history.

## What it includes

- Champion banner and chronological history for every record book
- Trusted “beat the current champion” crown handoff
- Editable randomly generated build names
- Creator nicknames and exact game build codes
- One-click copy controls
- Browsable 160-item catalog with instant partial-name filtering
- Shared persistence through Netlify Blobs
- Responsive, accessible interface with an empty local preview
- Server-side validation, a bot honeypot, and a small IP submission throttle

## Run it locally

Use Node.js 22 or newer, then install dependencies and start the Vite preview:

```bash
npm install
npm run dev
```

The plain Vite preview starts empty and saves new entries to local storage. That lets you test the entire interface without a Netlify account.

To exercise the real Function and Blob integration, install the Netlify CLI and run `netlify dev` from a linked Netlify project.

## Deploy to Netlify for free

1. Push this folder to a GitHub, GitLab, or Bitbucket repository.
2. In Netlify, choose **Add new project → Import an existing project**.
3. Select the repository. Netlify will read `netlify.toml`; the build command is `npm run build` and the publish directory is `dist`.
4. Deploy, review the private preview, and publish it when ready.

No database provisioning or environment variables are required. The first Function request automatically uses site-level Netlify Blob stores. Stored builds survive future deploys.

Netlify's free plan is usage-limited. This project performs one Function read when the page opens and Blob writes only when a friend submits a build, which suits a small private group. Keep an eye on the usage meter if the link becomes public.

## Champion rule

Within each record book, the most recently submitted build with `claimedChampion: true` owns the banner. A submission without the checkbox enters history and cannot displace the current champion. If a record book has no crowned build yet, its first submission becomes the visible champion automatically.

This is intentionally a trust-based workflow for a group of friends; it does not attempt to calculate combat strength from the opaque game string.

## Data and image notes

The website stores text build records and the public URL of the selected wiki image. It does not copy image files into Netlify Blobs. The small item catalog is bundled for instant filtering, while the images themselves remain hosted at `oakentower.wiki.gg` and subject to the wiki and game owners' respective licenses.

The site is a community project and is not affiliated with Oaken Tower.

## Commands

```bash
npm run dev       # local Vite preview with browser-local data
npm test          # domain tests for categories and crown ordering
npm run build     # production bundle
npm run preview   # preview the production bundle locally
```
