# Church at Garrett | Website and app plan

**Implementation update, December 2026** — The integrated build now includes [My Church](MY-CHURCH.md) at `/my-church`. Use `npm start` for the connected app or `npm run demo` for an isolated local preview. The original planning notes and file-only walkthrough below are historical. The implementation uses Apps Script, private Sheets, email codes and a same-origin server function.

**Selected design — The Welcome (A)**

A first-time visitor should be able to find the church and walk in on Sunday without creating an account. A returning member or staff person should be able to reach the future app from the same navigation on any page.

[View the homepage](index.html) · [Preview member and staff tools](login.html) · [Review the other concepts](compare.html)

## What is built

The local site uses the supplied Church at Garrett logo, the church’s real photos and the full statement of faith from the supplied research. Eleven pages work as static HTML. The review version adds two alternative homepages, a comparison page, and an interactive app walkthrough. It has no accounts, passwords, database, or member records.

| Destination | Visitor task | Current behavior |
| --- | --- | --- |
| [Home](index.html) | Decide whether to visit or watch | Two exterior photos, service times, directions, church history, and next steps |
| [Plan Your Visit](visit.html) | Prepare for a first Sunday | Entrance photo, address, class ages, nursery, dress, and contact |
| [Our Church](about.html) and [beliefs](beliefs.html) | Meet the team and explore doctrine | Four leadership profiles and the statement of faith with references |
| [Ministries](ministries.html) | Find a group or a way to serve | Children and students, home fellowship, senior visits, and local outreach |
| [Calendar](calendar.html) | Confirm gatherings | Regular times plus the church’s Google Calendar for changes |
| [Watch](watch.html), [video](sermons.html), and [audio](listen.html) | Follow a service or catch up | Facebook, six YouTube videos from 2020, and 15 original MP3s from 2018 |
| [Contact & Prayer](contact.html) | Reach the church | Click to call or open a draft in the visitor’s email app. Messages go to the general inbox. |
| [Give](give.html) | Support the ministry | The church’s existing FaithTeams page handles giving |

## How the app will fit

Use one **Log In** entry for both members and staff. The website can launch independently. The proposed app would live at `app.churchatgarrett.org` with its own web sign-in. That domain and hosting are proposals. The website only needs the final HTTPS login address.

1. A member accepts a church invitation and verifies their email with a managed identity provider. A verified account without approved membership gets a pending screen with a way to contact the office.
2. On later visits the app checks the session and looks up active church membership. Members see their week, groups, and account. Staff with an assigned permission can also open staff tools after a second authentication factor.
3. The app handles account recovery, sign-out, and returning to the public website. A future phone app can use the same identity provider and data service.
4. Treat the Member and Staff controls on the local preview as a way to compare designs only. The live app determines permissions on the server. Nobody can select their own role at sign-in.

| Capability | Member | Staff with assigned permission |
| --- | --- | --- |
| Schedule and announcements | View public and eligible group updates, save events, manage reminders | Create drafts, select audience, preview and publish |
| Groups | See own groups and their meeting details | Manage assigned groups and invitations |
| Account | Edit own profile and notification choices | Review membership requests if authorized |
| Media | Access public messages and recordings | Publish a title, date, speaker, and media link |
| Staff access | No role management | Only a designated administrator grants or revokes staff access |

**Keep private information separate.** No directory, children’s records, donation history, or prayer inbox is proposed for the first release. Keep group locations and attendance private. Before offering a pastoral inbox, agree who receives a request, how long to keep it, and what the sender sees. Keep payments with FaithTeams.

## Implementation sequence

### 1. Prepare the public release

- Confirm the current leadership, photo permissions, class ages, service schedule, holiday exceptions, and which Facebook destination to use for livestreams. Verify Google Calendar visibility, email delivery and the giving recipient with church staff.
- The original privacy link returned a missing page. Publish an approved privacy notice before launch. The contact page uses the displayed church email. Its previous link pointed at a demo address.
- Preserve the 15 audio files under their original `/mt-content/uploads/` paths or migrate them and update `archive.json` before changing the domain. The recordings currently stream from the original server. The videos link to YouTube.
- Verify the configured permanent redirects from `/about-us/`, `/about-us/what-we-believe/`, `/ministries/`, `/calendar/`, `/about-us/service-cale/`, `/media/`, `/media/sermon-video/`, `/media/sermon-audio/`, `/contact-us/`, `/giving/`, and `/giving-2/` to the matching new pages. Retain a backup of the legacy site.
- Check the production canonical URLs and sitemap. Vercel previews are marked noindex. Test the final domain on real phones, keyboard navigation, and the external handoffs.

### 2. Build the app and pilot access

- Select an identity provider and a database. Start with accounts keyed by immutable provider ID, approved memberships, staff permissions, groups and group assignments, and audit records. Invite a small set of members and staff.
- Require staff MFA and recheck permissions for every protected read and write. Default to no access. Keep the app session on the app host. Log grants, revocations and publishing changes without storing private message bodies. See [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) and [MFA guidance](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html).
- Test pending, active, suspended, and revoked accounts. Confirm that another member’s information and unassigned groups stay inaccessible, that expired invitations fail, and that a staff demotion removes publishing access even with an existing session.
- Set the verified login URL in the website configuration only after the pilot passes. Test sign-in, cancellation, recovery, and sign-out on desktop and mobile.

### 3. Let staff update the website and app together

Keep Google Calendar as the public event source until staff agree to replace it. Add announcements and sermon records with a title, audience, draft or published state, publish date, and expiry. The app serves permitted records to signed-in users. A separate public feed returns published, current, public entries only. Rebuild the public pages after publication and keep the last successful version if the feed is unavailable.

Pilot one public event change and one group-only update. Check that the public change appears on both surfaces and the private update never enters public HTML, feeds, or caches.

## Project files

- Open `index.html` directly. Use `node build.cjs` to rebuild local previews after editing the templates in `build.cjs`, content in `church-copy.json`, `beliefs.json` or `archive.json`, or the login setting in `app.config.json`. The build uses Node’s built-in modules.
- Run `node build.cjs --site` to create the separate public staging folder `site/`. Vercel uses the separate dist output described in [VERCEL.md](VERCEL.md). It excludes the app mockup and comparison pages.
- Leave `loginUrl` at `null` until a real app is available. The review site then shows the walkthrough and the staging build hides Log In. With a canonical HTTPS login address configured, both link to the app. Keep credentials and private keys out of the website.
- Shared appearance and interactions live in `church.css` and `church.js`. The original research and photos remain in the workspace. No generated artwork is used.
