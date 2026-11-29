# 大学生智能作业提醒助手 — Mobile PWA (Version 3.0)

A real, installable mobile web app based on your **Python Tkinter Version 2.0** project. This is a separate web implementation; the Python code is not executed by the iPhone.

## Included files and what they do

| File | Purpose |
|---|---|
| `index.html` | App layout, pages, forms and buttons |
| `styles.css` | Dark navy theme and phone / desktop layouts |
| `app.js` | Tasks, countdowns, calendar, CSV/JSON import, export |
| `manifest.webmanifest` | Name, icon, display settings for installation |
| `sw.js` | Cache essential resources for offline opening after first successful load |
| `icons/` | Home Screen icons (192px, 512px, Apple icon) |
| `.nojekyll` | Allow GitHub Pages to serve files as-is |

## Step 1 — Test on your Mac

1. Unzip the ZIP file and open the `Assignment_Reminder_PWA_3.0` folder in Finder.
2. In Terminal type `cd ` (with a space), drag this folder into Terminal, and press Return.
3. Type `python3 -m http.server 8000` and press Return.
4. Open `http://localhost:8000/` in Safari or Chrome on the Mac.
5. Click **工具 → 添加演示数据** for a quick demonstration.
6. Try adding, editing, completing and deleting an assignment. Try 月历 and its month navigation.
7. To stop the local server, press **Control + C** in Terminal.

**Important:** Double-clicking `index.html` in Finder may show the layout, but won't give you proper service-worker/offline installation. Run a local server (or HTTPS host) instead.

## Step 2 — Import your existing Python assignments

Your original PyCharm project saves records in a file called **`assignments.json`**.

- On the Mac: In Finder locate `~/PycharmProjects/程序设计大作业/assignments.json` (or the actual folder where your working Python version is saved).
- Make a backup of this file before editing anything.
- In the PWA, choose **工具 → 选择 JSON 文件** and select `assignments.json`.
- The app imports `id, platform, course, name, deadline, done` records, skips invalid rows and duplicates.
- To move to your iPhone, make the `assignments.json` accessible through the iPhone Files app (for example AirDrop, iCloud Drive, or another method you control), then import the JSON on the iPhone PWA separately.

**Note:** Python and phone data are separate! The PWA stores records in each browser's local storage. Editing on your Mac does **not** automatically sync changes to the iPhone.

## Step 3 — Make it available on iPhone (free option: GitHub Pages)

The iPhone needs a real **HTTPS** website to install this as a PWA. Your Mac's `localhost:8000` URL is only local to the Mac, not the iPhone.

1. Create a GitHub account if you don't have one.
2. Create a **public** repository, for example `assignment-reminder-mobile`.
3. Upload the **contents** of this folder to the repository ROOT: `index.html`, `styles.css`, `app.js`, `sw.js`, `manifest.webmanifest`, `icons/` and `.nojekyll`. Never upload your private `assignments.json` or other personal data files.
4. Open repo **Settings → Pages → Build and deployment**. Choose **Deploy from a branch**; select `main` and `/(root)` and save.
5. Open the published URL from the Pages settings. It will look like `https://YOUR-USERNAME.github.io/assignment-reminder-mobile/`.
6. On your **iPhone**, open that HTTPS URL in **Safari**. Tap **Share → Add to Home Screen**, enable **Open as Web App** if offered, then tap **Add**.
7. Open the Home Screen icon, go to **工具 → 选择 JSON 文件** to import your own assignments.

Your code is public on a public GitHub Pages repository, but the assignments entered on the phone stay inside that phone's local browser storage unless you explicitly export or share them.

## What works in this PWA

- Add, edit, delete and mark assignments completed
- Multiple platforms (MOOC, 超星学习通, 其他)
- Deadline status and remaining time updates every ~30 seconds while open
- 4 statistics and task filters
- Upcoming first by nearest deadline, then overdue, then completed
- Monthly calendar: desktop grid shows up to two assignment names per day; mobile has **full month agenda with all names visible without selecting individual days**
- Import Python `assignments.json`, and export backups
- Import/export CSV with header `platform,course,name,deadline,done`
- Export future unfinished assignments to `.ics` with 3-day, 1-day, 3-hour alarm requests
- Offline reopening after online first load, with installed PWA and cached assets

## Limitations and safety

- **No automatic MOOC/超星 account connection.** Users enter or import their own data.
- **No true push notification from this PWA.** `.ics` must be manually imported into Apple Calendar; check alert/notification settings there. On iPhone, Apple officially documents importing `.ics` attachments from the **Mail** app; simply opening an `.ics` file in Files may not offer an import button. On Mac, Calendar supports File → Import.
- **No automatic phone-Mac sync.** Import/export JSON manually.
- **No login or cloud database.** Browser storage may be lost if browsing data is cleared or the app is removed; export regular backups.
- Updating deadlines after importing `.ics` does not automatically update Apple Calendar; re-export and handle old events carefully to avoid duplicates.
- The first visit to the hosted PWA requires internet; later cached visits can work offline. Offline capability depends on browser cache policies.

## CSV example

```csv
platform,course,name,deadline,done
中国大学MOOC,程序设计基础,Python第九周作业,2026-12-05 23:59,false
超星学习通,行为金融,小组讨论报告,2026-12-10 18:00,false
```

## Key Python ↔ PWA comparison for your teacher

| Python 2.0 | Mobile PWA |
|---|---|
| Tkinter window and buttons | HTML buttons and forms + CSS |
| Python `datetime` | JavaScript `Date` |
| Python `if`, `for`, `sorted()` | JavaScript conditional, loops and `sort()` |
| `assignments.json` file | Browser `localStorage`, with compatible JSON import/export |
| Python `calendar` module | JavaScript month-day calculation |
| Python CSV module | JavaScript CSV parser |
| Python `.ics` calendar export | JavaScript `.ics` calendar export |
| Python runs from PyCharm | Web app runs from browser / Home Screen |

The mobile PWA is a **companion demonstration**, not a replacement for the Python coursework submission. This independent educational prototype is **not affiliated with MOOC, 超星学习通 or their operators**.
