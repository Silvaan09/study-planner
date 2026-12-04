<div align="center">

<img src="build/icon.png" alt="Study Planner icon" width="96" />

# Study Planner

**Plan your university semester around a visual weekly timetable.**<br>
Track which lectures you've completed, plan when you'll work on each exercise, and never lose sight of a deadline.

Windows desktop app · works fully offline · your data stays on your PC

![Weekly timetable](docs/screenshots/timetable.png)

</div>

## Features

- **Your whole week on one screen.** Lectures, the days you've planned to work on each exercise, deadlines and exams, all in one timetable. 
- **Plan the work, not just the deadline.** Pick the days you'll actually sit down for each exercise and check off every session as you go. Break the big ones into steps. Finishing an exercise and handing it in are separate, so nothing drops off your list before it's submitted. A whole series (`Problem Set 01`, `02`, …) is set up in one go, with or without numbers in the titles.
- **Start every day knowing what matters.** The Today page shows what's on right now, what's next, what to get done today and what's coming up this week, with a streak for every day you finish everything.
- **Nothing slips through.** Missed lectures and unfinished exercises pile up in one Outstanding list until you deal with them, next to your backlog per subject and the coming week: drag an exercise onto a day to plan when you'll catch up, even after its deadline. Every exam counts down.
- **Built around your actual semester.** Courses that start late or end early, autumn breaks and public holidays: lectures only show up when they really take place. After the semester, the weeks until your last exam are marked as your exam study period, and can have their own breaks too.
- **Deadlines on their own.** Sign-ups and other things with nothing to work on can have just a deadline.
- **All your semesters, grades and credits.** Enter each subject's credits and grade (Swiss 1–6) or pass/fail result, and the Semesters page shows your average per semester and overall, the credits you've earned, and a day-by-day grid of each semester so you can see at a glance where you fell behind.
- **Zoom in on one subject.** Click a subject and everything else fades out, so you can see where you stand in it.
- **Make it yours.** Three themes in Settings: Paper (light), Slate (the default dark) and Obsidian (near-black). Pick how the subject colours show on cards, and which hours the timetable shows.
- **Fits a smaller window.** Not maximized? The timetable switches to compact cards and a one-line header, so your week stays readable next to other windows.
- **Checking things off feels good.** A soft ding for every lecture and exercise, confetti when your week is done.
- **Your data stays yours.** Everything lives offline on your PC, with daily backups you can restore with one click, a trash bin for anything you delete, and updates that install themselves without touching your data. It can start with Windows, waiting in the taskbar.

## Screenshots

![Today page with the streak, the next lecture, today's schedule and to-dos, upcoming deadlines and exam countdowns](docs/screenshots/today.png)

| Plan recurring exercises with checklists | See what's still open and plan when to catch up |
|---|---|
| ![Creating a recurring exercise planned every Thursday with a three-step checklist, the date picker open](docs/screenshots/exercise-dialog.png) | ![Outstanding list with overdue exercises, the backlog per subject and the next seven days to plan them into](docs/screenshots/outstanding.png) |

| All your semesters | Where you stand in a semester |
|---|---|
| ![Semesters page with the overall average, earned credits, the average per semester and a card for each semester](docs/screenshots/semesters.png) | ![A semester's subjects with credits and grades, and a day-by-day activity grid showing each subject's progress on a hovered day](docs/screenshots/semester-activity.png) |

| Focus on one subject | Manage your subjects |
|---|---|
| ![Timetable with only Mathematics highlighted and the other subjects greyed out](docs/screenshots/subject-focus.png) | ![Subjects overview with exam countdowns, weekly lectures and an expanded exercise series](docs/screenshots/subjects.png) |

| Paper (light theme) | Obsidian (dark theme) |
|---|---|
| ![The weekly timetable in the light Paper theme](docs/screenshots/theme-paper.png) | ![The weekly timetable in the near-black Obsidian theme](docs/screenshots/theme-obsidian.png) |

![Confetti and a "Week complete!" message after checking off the last lecture of the week](docs/screenshots/week-complete.png)

## Installation

1. Download `Study-Planner-Setup-<version>.exe` from the [Releases](../../releases) page.
2. Run the installer. It installs for your user account and adds a desktop and Start-menu shortcut.

The installer isn't code-signed, so Windows SmartScreen may show a warning the first time. Choose **More info → Run anyway**.

From version 1.10.0 on, the app updates itself: it checks GitHub for a new version when it starts, downloads it in the background and installs it when you close the app (or right away via **Settings → Updates → Restart & update**). Older versions update by installing the newer version over them once. Your data is kept either way.

## Your data

Everything is stored locally in a SQLite database in `%APPDATA%\StudyPlanner\`, separate from the program itself. There's no account and no cloud, and no internet connection is needed (except to look for updates).

- A backup is saved automatically once a day (the last 14 are kept) and before every database upgrade.
- **Settings → Data & backups** in the app shows the exact location, can create a backup on demand (with a name, so you remember why you made it), and restores any backup (or a backup file from elsewhere) with one click. Your current data is backed up first, so a restore can be undone.

## Building from source

Requires Windows and [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install
npm run dev      # run the app with live reload (uses a separate development data folder)
npm test         # run the tests
npm run dist     # build the installer into release/
```

Built with Electron, React, TypeScript and SQLite. [CLAUDE.md](CLAUDE.md) describes the architecture, data model and the rules for changing the database; [CHANGELOG.md](CHANGELOG.md) lists what changed in each version.

## License

[MIT](LICENSE) © 2026 Silvan Meier
