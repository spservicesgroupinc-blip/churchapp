# My Church · Church at Garrett

Run `npm start` and open [My Church](http://localhost:4317/my-church). Use the site’s **My Church** link to return. The file-only HTML review pages are separate.

## Try the demo

Run `npm run demo` and open [My Church](http://localhost:4317/my-church). Choose **Create account** and use a test email and a unique password of at least eight characters. You can also choose **Try a sample account** on the sign-in screen. Enter **1234** for Jamie (member) or **5678** for Jordan (staff). The local simulation keeps accounts in memory until the server stops.

For the hosted demo, deploy [Code.gs](google/Code.gs) with access to the private workbook. The **Demo Accounts** tab uses four headers in order, `Email`, `Display name`, `Password hash`, `Created`. Set only `CHURCH_SCRIPT_URL` in Vercel to the web app’s `/exec` URL and redeploy. For a connected local preview, set the same variable in `.env.local` and run `npm start`.

The demo stores account records in Sheets without verifying email ownership. Community activity and notes use isolated sample data in the Apps Script cache for up to six hours and can disappear earlier. Use sample information only. For the separate approved-roster flow, configure the gateway key below and rebuild. Demo accounts never grant roster access.

## Connect Google for real members

1. The [private workbook](https://docs.google.com/spreadsheets/d/1qipe7-gL9Va7jT9wG1YTtOKeEa9jtX3p6JHu7MuZmdo/edit?usp=drivesdk) is in [the church Drive folder](https://drive.google.com/drive/folders/1PXiMI6l5vgGU-70bbL_g0MEML3Kh2llv). Keep both restricted. Anyone with access to the database can read its contents, including sermon notes and prayer requests. Only trusted administrators should edit it.
2. In the connected Google account, put [Code.gs](google/Code.gs) in a standalone Apps Script project. Run **setup** once and authorize Sheets and sending email. Setup checks the column headers and creates the gateway key. It sends no mail. Deploy as a web app running as the owner, with access set to **Anyone**. Requests must present the private key. When updating the code, edit the existing deployment and select a new version to keep the URL.
3. Copy the deployment’s `/exec` URL to `CHURCH_SCRIPT_URL` in the git-ignored `.env.local` file. Copy **Project Settings → Script Properties → GATEWAY_KEY** to `CHURCH_GATEWAY_KEY` in the same file. Keep the key out of chat, Sheets, source code, and browser config. The local server reads these settings on each request.
4. For hosting, set those same two server variables on the Vercel project and deploy the project root. A static upload of dist alone cannot handle sign-in. Use a separate test workbook and deployment for untrusted previews.

## Approve a member

In **Members**, use one row per person. Enter their email in A, display name in B, and exactly `member` or `staff` in C. Optional groups in D are comma-separated and case-sensitive. Leave E blank. The first code request assigns a permanent ID. Never reuse an ID for a different person.

For each staff account, add a separate Script Property named `staff:` followed by the lowercase email address, for example `staff:leader@example.org`. Use a unique, randomly generated value of at least 16 characters. Give it privately to that person. Staff enter it after the email code. Never give anyone the gateway key to sign in.

Email codes last 10 minutes and allow five attempts. Wait a minute before requesting a replacement. Member sessions last 72 hours and staff sessions last 8 hours. Change a role to `inactive` to block further access. Clear the ID as well before reinstating someone if you need to invalidate older sessions permanently. A new ID starts a separate notes history.

## Weekly use

- Staff can post an update, create an event in Garrett time or add a sermon from **Menu → Staff tools**. Public updates reach app guests. Member content and group content are checked separately. The public website links to the app. The website’s own calendar and copy are managed separately.
- Keep recordings in their existing services or link a separately published Drive file. A public recording needs its own viewable link. Never make the database folder public.
- Posts and events can be retired by clearing their ID in column A. For a post with replies, also retire replies that refer to its ID in column H. Remove a service alert when the disruption ends. The normal schedule and Watch live link are time-based. Confirm exceptions with the church calendar.
- Prayer requests are visible to the selected group or all members. They are not confidential messages to a pastor. Agree on retention and privacy rules before inviting the congregation.
- Install from the app menu. Offline mode retains the public schedule, app shell and archive titles. Recordings, sign-in, new posts and saved notes require a connection.

## Local checks

`npm test` runs the build, output checks and simulated Google tests. Stop the local server before switching between `npm start` and `npm run demo`.
