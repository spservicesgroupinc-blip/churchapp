# Church at Garrett on Vercel

Use this directory as the project root. The Vercel settings in vercel.json select the static preset, skip dependency installation and run npm run build on Node 24. The only published folder is dist. The site needs no credentials or third-party build dependencies.

## Before launch

1. Build a preview first. The floating menu opens from the left. The desktop shortcuts sit in a side rail and mobile shortcuts stay at the bottom. When loginUrl in app.config.json is null, the deployed version has no account link. The local review site includes a walkthrough. Configure only an approved HTTPS app sign-in address when available.
2. Test service times, the contact email draft, Facebook, calendar access and the FaithTeams recipient. The contact form opens the user's mail app. It does not submit to a server.
3. Preserve the 15 MP3s under the existing /mt-content/uploads locations or update archive.json to an independent media host before moving churchatgarrett.org. Vercel previews play from the old host. The audio files are not in this bundle.
4. Confirm the existing team photo of Pastor Tom and Laurie as the fallback for the missing homepage portrait. Review the original church copy and supply a working privacy notice. The original privacy link returned 404.
5. Verify redirects, sitemap and indexing on the intended host. VERCEL_ENV is read at build time. Only production builds generate indexable pages, using https://churchatgarrett.org as the canonical origin. If the domain changes, update build.cjs and verify.cjs. Use a production build for launch so preview noindex tags are not retained.

## Local checks

Run npm test for syntax, a clean URL build and output checks. Use npm run review to generate local file previews. Use node build.cjs --site to generate the standalone public version with relative links for offline review. The dist folder uses extensionless HTTP routes and is meant for Vercel. Keep the source directory, local HTML previews and review materials outside the published directory.

The source copy is in church-copy.json and beliefs.json. The verifier checks every source passage in the rendered site, including the exact pastor quotation and contact link text. Only change the source with the church's approval.
