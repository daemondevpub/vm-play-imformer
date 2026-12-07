# Runbook

How to operate the monitor day to day, and what to do when something breaks.

## Quick reference

| Thing | Where |
| --- | --- |
| The sheet | [Play Store Monitor](https://docs.google.com/spreadsheets/d/1xW4Vysydlj8E13hHduALupTI2shbg0Q10kSvZckf6TE/edit) |
| Run history and logs | [Actions tab](https://github.com/daemondevpub/vm-play-imformer/actions) |
| Watchdog (keeps the schedule alive) | [setup and troubleshooting](docs/apps-script/README.md) |
| Secrets | [Repository secrets](https://github.com/daemondevpub/vm-play-imformer/settings/secrets/actions) |
| Templates | [WhatsApp Manager](https://business.facebook.com/wa/manage/message-templates/?waba_id=1570347831235441) |
| Recipients and test sends | [API Setup](https://developers.facebook.com/apps/1392401916192323/use_cases/customize/api-testing-v2/?product_route=whatsapp-business) |

---

## Adding new apps

**Paste the package name into the next empty cell in column A. That is the
entire process.**

- Order does not matter. Gaps do not matter.
- Duplicates are ignored automatically, case-insensitively.
- Never type in columns B through J. The tool owns those and overwrites them.
- A malformed package name is marked `invalid` in column D and never requested,
  so check column D if an app seems to be ignored.

Within about 13 minutes the app is being checked. It sits at `pending` until its
listing appears, then flips to `live` and you both get an ADDED message.

## Renaming a developer account on Play Store

Just rename it. Nothing to do here.

The monitor notices when the **next app goes live** under that account: it
re-reads one app from each account it knows, spots which one now answers to the
new name, and rewrites every row for it. The alert then continues from the real
total, for example `8 -> 9`, rather than restarting at `0 -> 1`.

Until that next app appears, the sheet still shows the old name. Counts remain
correct either way. If you want the sheet brought up to date sooner, publishing
anything under that account does it.

The run log reports `resynced N renamed developer account(s) across M row(s)`
when this happens.

## Removing an app from monitoring

Delete its row. Rows are matched by package name, not position, so deleting or
inserting rows between runs is safe.

## Reading the sheet

| Column | Meaning |
| --- | --- |
| A | Package name. Yours to edit. |
| B, C | App name and developer account, filled in when the app first goes live |
| D | `pending` (never seen live), `live`, `removed`, or `invalid` |
| E | When it first went live |
| F | When it was last removed |
| G | When its status last changed |
| H | Internal. An unconfirmed observation waiting for a second run. Ignore it. |
| J2 | When the monitor last ran. **This is your heartbeat.** |

**If J2 is more than about an hour old, the monitor has stopped.** That is the
single most useful thing to check.

## Reading the alerts

- **ADDED** — the listing appeared. Either published for the first time, or it
  came back after being gone.
- **REMOVED** — the listing is gone. It is not possible to tell unlisted from
  suspended from self-unpublished, because the public store page looks identical
  in all three cases.

Silence means nothing changed. The monitor only speaks when something happens.

---

## Troubleshooting

### You get a "Run failed" email

Open the failed run in the Actions tab and read the last line of the
**Check listings** step. The run deliberately fails on anything that needs your
attention, so the email is the alerting channel. Do not filter it away.

| What the log says | Cause | Fix |
| --- | --- | --- |
| `WhatsApp send failed: ... API access blocked` | Meta blocked the developer account | Open <https://developers.facebook.com/apps/1392401916192323/required-actions/>, complete the OTP challenge, wait a few minutes |
| `WhatsApp send failed: ... 132001 ... does not exist` | A template was edited, deleted, or renamed | Check the template is Active, and that its name and language still match `TEMPLATE_ADDED` / `TEMPLATE_REMOVED` / `TEMPLATE_LANGUAGE` |
| `WhatsApp send failed: ... 131030` or recipient errors | A number in `WHATSAPP_RECIPIENTS` is not verified with Meta | Verify it on the API Setup page first, then fix the secret |
| `Missing required environment variable: X` | A secret is missing or misnamed | Re-add it, matching the name exactly |
| `Google Sheets API error 403` | The sheet is no longer shared with the service account, or shared as Viewer | Re-share as **Editor** |
| `more than half of all checks were inconclusive` | Google is throttling the runner | Usually transient, resolves itself. If it persists, lower the `CONCURRENCY` variable to 10 |
| `canary listing resolved as live` | Play Store stopped returning 404 for missing apps | Serious: removal detection is broken. Tell whoever maintains this |

**A failed send is never a lost alert.** The change is not recorded, so the next
run detects it again and retries. Fix the cause and the queued alerts deliver
themselves. This is why the emails repeat every few minutes until resolved.

### Alerts stopped but no failure emails

Check `J2` in the sheet.

- **J2 is stale** — the schedule stopped. In order of likelihood:
  1. **GitHub silently stopped firing the schedule.** It shows the workflow as
     active and its status page reports no incident, but no runs start. This has
     happened, for over four hours. The [watchdog](docs/apps-script/README.md)
     exists to cover it; if J2 is stale, check the watchdog is still installed.
  2. GitHub disabled the schedule after 60 days of repository inactivity. There
     is a warning email. Re-enable the workflow in the Actions tab.
- **J2 is current** — the monitor is running and genuinely has nothing to report.
- **J2 is current but you expected an alert** — check the `SUPPRESS_ALERTS`
  repository variable is deleted. If it exists and is `true`, everything is
  recorded silently and nothing is ever sent.

### Runs are slower than 10 minutes apart

Expected. GitHub's scheduler is best effort and drops runs under load. Measured
11 to 15 minutes against a 5 minute cron. There is no setting that fixes this.

---

## Recovering a reclaimed test number

Meta's test phone number is a development resource and can be reclaimed without
notice. When it happens, every send fails with:

```
Object with ID '...' does not exist, cannot be loaded due to missing
permissions, or does not support this operation   (code 100)
```

and the API Setup page shows **"No phone numbers available for this app."**

Detection keeps working throughout and alerts queue rather than being lost, so
nothing is missed once sends are restored.

Work through these in order. Claiming a number may also create a **new**
WhatsApp Business Account, which is why the templates and asset assignment have
to be redone.

### 1. Claim a new test number

On [API Setup](https://developers.facebook.com/apps/1392401916192323/use_cases/customize/api-testing-v2/?product_route=whatsapp-business),
click **Claim test number**. When the panel fills in, copy both:

- **Phone Number ID** — goes in the `META_PHONE_NUMBER_ID` secret
- **WhatsApp Business account ID** — needed to find the right account below

### 1b. Register the number for Cloud API

**Do this even though the console does not ask for it.** A freshly claimed test
number is verified but often not registered for Cloud API messaging, and the
console's own "Send message" button fails to register it, reporting:

```
There was a problem registering +1 (555) ...
Unsupported post request. Object with ID '...' does not exist, cannot be
loaded due to missing permissions, or does not support this operation.
```

That message is misleading. The number exists and reads fine; it simply cannot
send. The giveaway is `platform_type: NOT_APPLICABLE` instead of `CLOUD_API`.

Check it, replacing the id with the new one:

```bash
read -s "T?Paste permanent token: "; echo; curl -s -H "Authorization: Bearer $T" "https://graph.facebook.com/v25.0/<PHONE_NUMBER_ID>?fields=display_phone_number,platform_type,throughput,code_verification_status" | python3 -m json.tool
```

If `platform_type` is not `CLOUD_API`, register it. The PIN is the number's
two-step verification PIN: choose six digits and keep them somewhere private,
because re-registering later with a different PIN fails.

```bash
read -s "T?Paste permanent token: "; echo; read -s "P?Choose a 6-digit PIN: "; echo; curl -s -X POST "https://graph.facebook.com/v25.0/<PHONE_NUMBER_ID>/register" -H "Authorization: Bearer $T" -H "Content-Type: application/json" -d "{\"messaging_product\":\"whatsapp\",\"pin\":\"$P\"}" | python3 -m json.tool
```

Expect `{"success": true}`. Re-run the check: `platform_type` should now be
`CLOUD_API` and `throughput.level` `STANDARD`.

> The PIN is a credential. Never record it in this repository, which is public.
> Keep it with your other secrets.

### 2. Check the templates

Open [Message templates](https://business.facebook.com/wa/manage/message-templates)
and select the new test account in the picker at the top right.

If `play_store_app_added` and `play_store_app_removed` are both listed as
**Active**, skip to step 3. Otherwise recreate the missing ones:

Category **Utility**, sub-option **Default**. Name exactly as above. Language
**English (US)**. Header and footer empty, no buttons.

`play_store_app_added` body (should read **163/1048**):

```
📱 *PLAY STORE UPDATE - ADDED*

🏢 *{{1}}*
📊 App Count: {{2}} → {{3}}

✅ Added: *{{4}}* ({{5}})

https://play.google.com/store/apps/details?id={{6}}

🕐 {{7}} IST
```

`play_store_app_removed` body (should read **167/1048**):

```
📱 *PLAY STORE UPDATE - REMOVED*

🏢 *{{1}}*
📊 App Count: {{2}} → {{3}}

❌ Removed: *{{4}}* ({{5}})

https://play.google.com/store/apps/details?id={{6}}

🕐 {{7}} IST
```

Samples for both: `VASU COMPANY LLC`, `12`, `13`, `Vasu App Name`,
`com.vasu.app`, `com.vasu.app`, `2:51 PM` — swapping `12` and `13` for the
removed one. Note the package name appears twice: once shown in brackets, once
completing the store link.

Variable numbers must stay ascending through the body. The fixed part of the
URL lives in the template and only the package travels as a parameter, because
a whole URL would exceed the 60 character parameter cap and be truncated into a
broken link.

If Meta warns the category does not match and suggests Marketing, keep
**Utility** and continue. Marketing messages can be throttled and opted out of,
which would silently drop alerts.

### 3. Assign the new account to the system user

[Business Settings → System users](https://business.facebook.com/latest/settings/system_users)
→ **Listing Watcher** → **Assign assets** → **WhatsApp accounts** → the new test
account → **Full control** → Save.

The Assigned assets tab must afterwards list both the app and the new WhatsApp
account. Missing this gives a permissions error on every send.

### 4. Re-verify the recipients

A new test number starts with an empty recipient list. On API Setup, open the
**Recipient** dropdown → **Manage phone number list**, and add both numbers in
full international form, digits only. Each receives a code on WhatsApp that must
be entered.

### 5. Prove it works before touching GitHub

On API Setup click **Generate token** (temporary, 24 hours), pick a recipient,
leave the message as Hello World, and **Send message**. Confirm it arrives.
Repeat for the second recipient.

### 6. Update the secret

Set [`META_PHONE_NUMBER_ID`](https://github.com/daemondevpub/vm-play-imformer/settings/secrets/actions)
to the new Phone Number ID.

Leave this until last. While templates are still In review, runs fail with error
132001 and retry; that is harmless but noisy.

### 7. Confirm

The next run should go green and deliver whatever queued up. Check the
[Actions tab](https://github.com/daemondevpub/vm-play-imformer/actions).

## Occasional maintenance

**Adding a third recipient.** Meta's test number allows 5. Verify the number on
the API Setup page first, confirm with a Hello World send, then add it to the
`WHATSAPP_RECIPIENTS` secret, comma separated, digits only. Always in that
order: an unverified number in the secret makes every send fail.

**Editing a message template.** Any edit sends it back for review, and sends
fail until it is approved again. Change the name in the code rather than editing
a live template if you need both to keep working.

**The heartbeat workflow** commits a timestamp weekly so GitHub does not disable
the schedule. If you ever see a "scheduled workflows disabled" email, re-enable
in the Actions tab and check that workflow is still running.

**Nothing expires.** The system user token has no expiry, the deploy key has no
expiry, and the service account key has no expiry. There is no renewal date to
remember.

---

## What to never do

- **Never put a number in `WHATSAPP_RECIPIENTS` before verifying it with Meta.**
  Every send fails, no status is ever recorded, and you get an email every few
  minutes until it is fixed.
- **Never leave `SUPPRESS_ALERTS` set.** It silently disables every alert.
- **Never edit columns B through J.** They are overwritten and your edit will
  confuse the state machine.
- **Never paste the Meta token or the Google service account JSON anywhere
  public**, including issues, commits and logs. If either leaks, revoke it in
  Meta Business Settings or Google Cloud and update the GitHub secret.
