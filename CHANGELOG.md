# Changelog

Versions follow [semantic versioning](https://semver.org): **major** for changes you have to act on yourself or that remove features, **minor** for new features and visible UI changes (including automatic database migrations), **patch** for bug fixes and small tweaks.

## 2.8.0 — 2026-12-10
- **Every open session in Outstanding.** An exercise you work on over several days now has a row for each session you haven't ticked off yet, each under its own day, for example "session 2 of 3". Sessions you've ticked off in the timetable or on Today disappear from the list. Before, only the exercise's first planned day showed, even if you had already done it.
- **Done, ready to hand in.** Once all its sessions are ticked off (or you set it to Done) but it isn't handed in yet, an exercise moves to its deadline day and says "ready to hand in". This also works for an exercise planned on a single day: tick it off and it waits on its deadline until you hand it in.
- **Ticking every step finishes the exercise.** An exercise whose steps are all ticked now stays Done, ready to hand in, even when you click its session circles in the timetable afterwards. Before, clicking a session set it back to In progress. Its other sessions aren't ticked off for you.
- **Catching up stays amber.** In Outstanding, a session planned after the deadline shows how late it is in amber, like in the timetable, until its day has passed.

![The Outstanding page with a row per open session and an essay ready to hand in](https://raw.githubusercontent.com/Silvaan09/study-planner/v2.8.0/docs/screenshots/outstanding.png)

- Tests: Outstanding rows per open session, exercises finished through their steps, counts per exercise.
- README: the Outstanding screenshot retaken.

## 2.7.0 — 2026-12-04
- **Name your backups.** **Settings → Data & backups → Create backup now** now asks for a name, for example "Before deleting old subjects". The list of backups shows it instead of "Made by you", so you still know later why you made it. The name is optional.
- **Enter creates the exercise.** In the exercise window, pressing Enter in the title creates the exercise or task, or saves your changes when editing, just like the button at the bottom.
- **Breaks in the exam study period.** You can now also add holidays and breaks in the weeks between the end of the semester and your last exam, for example over Christmas. They show with their name in the timetable, the week title, the week list and on the Today page.
- **See where you are in the semester.** In the week list at the top of the timetable, the current week now has its own colour, even while you're looking at a different week.
- Tests: named backups, breaks in the exam study period.
- Development: the demo data has Christmas holidays in the exam study period.
- README: mentions named backups and breaks in the exam study period.

## 2.6.0 — 2026-12-03
- **Catch up after a deadline.** You can now plan a work session after an exercise's deadline: in the exercise window, by dragging a card in the timetable, or from the new **Plan it** panel. Late sessions are marked in amber with how late they are ("2 days after the deadline") in the timetable, the exercise window, Outstanding and Today. The exercise still counts as overdue until you hand it in.
- **Backlog by subject.** In a wide window, the **Outstanding** page now shows how much is overdue, open and left to catch up on in each subject, right next to the list. Click a subject to focus on it.
- **Plan it.** Below that, the next seven days with their lectures and planned sessions, so you can see which days are already full. Drag an exercise from the list onto a day to plan a session there (with Undo), or click a day to open it in the timetable.

![The Outstanding page with the backlog per subject and the next seven days next to the list](https://raw.githubusercontent.com/Silvaan09/study-planner/v2.6.0/docs/screenshots/outstanding.png)

- The two panels need a window about 1340 pixels wide or more; in smaller windows the page looks as before.
- Database schema v12 (planned days no longer have to come before the deadline). Existing data is kept; a backup is made automatically before the upgrade. After updating, older app versions can no longer open the database.
- Tests: sessions after the deadline, the v12 upgrade, the Outstanding panels.
- README: mentions the Outstanding panels and catching up after a deadline; screenshots retaken.

## 2.5.0 — 2026-12-03
- **Choose your timetable's hours.** **Settings → Timetable → Visible hours** sets when your day starts and ends: drag the two handles anywhere between 00:00 and 24:00 (at least four hours apart). Lectures outside these hours still show, and the day grows to fit them. When you open a week, it starts 45 minutes after your first hour, unless that would hide lectures.

![Settings → Timetable with the visible hours set from 07:00 to 21:00](https://raw.githubusercontent.com/Silvaan09/study-planner/v2.5.0/docs/screenshots/timetable-hours.png)

- **Smoother colour bars, in three styles.** The subject's colour bar on cards and rows no longer looks cut off at the corners: it now runs round them and thins out. **Settings → Appearance → Colour bars** offers two more styles, **Rounded stripe** (a stripe inside the card) and **Full edge** (fills the card's rounded edge). Your choice applies everywhere: the timetable, Today, Outstanding, Trash and Manage subjects.

![Settings → Appearance with the three themes and the three colour bar styles](https://raw.githubusercontent.com/Silvaan09/study-planner/v2.5.0/docs/screenshots/appearance.png)

- **Deadlines look like the rest.** The colour bar on the cards in the timetable's "Due" row is now drawn exactly like the one on "To do" cards.
- **Cleaner missed lectures.** The amber outline of a missed lecture no longer shows next to its colour bar: the bar covers the left edge completely. With **Rounded stripe**, the outline runs all the way round.
- **Steps stay with their exercise.** Under **To do today** on the Today page, the colour bar runs down past an exercise's steps, so they read as one block.
- **Tidier subject cards.** In **Manage subjects**, the coloured square always stays a square. A long subject name wraps onto more lines, with the square, credits and buttons lined up on its first line.
- **One look for narrow windows.** The "Timetable in narrow windows" setting is gone. Compact cards always show the subject, the title, the due date and the steps (the former **Stacked** option).
- Tests: the visible hours and the colour bar setting.
- README: mentions the visible hours and the colour bar styles; screenshots retaken.

## 2.4.0 — 2026-12-02
- **The timetable works in a smaller window.** When the window isn't maximized, the To do and Due cards get compact instead of squeezing their text into a column of single letters. Long titles end in "…" (hover a card to read all of it), and the To do and Due rows stay short, so the hours below stay in view. No more sideways scrollbars inside a day either. Maximized, everything looks as before.
- **Choose how compact.** **Settings → Appearance → Timetable in narrow windows** lets you pick **Stacked** (subject, title, due date and steps) or **Title only** (just the title and the steps, the colour bar shows the subject).

![The timetable in a smaller window with compact cards and a one-line header](https://raw.githubusercontent.com/Silvaan09/study-planner/v2.4.0/docs/screenshots/narrow-window.png)

- **The timetable header stays on one line.** In a narrow window the week counters hide, the week picker shows just "Week 12" and **+ Lecture** / **+ Exercise** become small icon buttons.
- **Exam study period in the activity grid.** On the Semesters page, the days of the exam study period fill in violet instead of green, so you can tell the two parts of a semester apart at a glance.
- **A wider Today page.** It now uses the whole window, and its two columns line up with the four boxes at the top.
- **Neater buttons.** Text in buttons, badges, menus and lists is now centred exactly, and lines up with its icon (the "Overdue" badges, **+ Lecture**, **+ Exercise** and many more sat a little low). Menu entries and buttons no longer end in "…" ("Edit", "Delete", "Edit steps", "Restore from file", …).
- **Fewer hover pop-ups.** The subjects and the Search button in the sidebar no longer show one at all. The check-off circles on the Today page and in the checklist editor, and the status menu on the Outstanding page, no longer explain how to click them: they just name the status. Hovering an exercise in **Manage subjects** says "Edit exercise" (or "Edit task").
- Tests: exam study period days in the activity grid, the compact card setting.
- README: mentions the compact timetable; the Today and Appearance screenshots are retaken, and there's a new one of a narrow window.

## 2.3.0 — 2026-11-24
- **Recurring exercises without numbers.** When you create a recurring exercise, the new **Titles** switch lets you choose between **Numbered** ("Problem Set 01", "Problem Set 02", …) and **Same title**, where every occurrence keeps the title exactly as you typed it. That fits things you do every week that aren't a numbered sheet, like "Summarize this week's lecture". Numbered stays the default.
- **Change it later.** Edit any exercise of a series with **Whole series** to switch its numbering on or off. Exercises whose title you changed individually are asked about first, as usual. Your existing series stay numbered.
- **Cleaner overdue deadlines.** The subject's colour bar on an overdue deadline in the timetable now runs right to the edge, with no red showing beside it.
- **Centred checkmarks and badge.** The checkmark in the check-off circles on the Outstanding and Today pages is centred, and so is the number in the sidebar's Outstanding badge.
- **Semesters page.** The explanation under "Activity" is gone.
- Database schema v11 (one new setting per exercise series). Existing data is kept; a backup is made automatically before the upgrade. After updating, older app versions can no longer open the database.
- Tests: series without numbers (creating, extending, switching, conflicts) and the v11 upgrade.
- README: mentions series without numbers; the semester activity screenshot is retaken.

## 2.2.1 — 2026-11-20
- **Tidier hover texts.** Hovering an exercise, a deadline or a lecture in the timetable no longer repeats its status, and the check-off circle and hand-in flag no longer say "click to change". The semester button in the sidebar no longer shows a tooltip.
- **Study weeks in the week list** only show how many exercises are done when you hover their dot, since there are no lectures in them.

## 2.2.0 — 2026-11-13
- **All your semesters on one page.** Click the semester at the top of the sidebar (or search for "Semesters") to open the new **Semesters** page. The **Overview** shows your overall average, the credits you've earned, a chart of your average per semester and a card for each semester. Each semester also has its own tab with its subjects, credits, results and average. Look at an old semester without leaving the one you're planning, or press **Open in planner** to switch to it. New semesters are created and edited here too.

![The Semesters page with the overall average, credits, the average per semester and a card for each semester](https://raw.githubusercontent.com/Silvaan09/study-planner/v2.2.0/docs/screenshots/semesters.png)

- **Credits and grades per subject.** When you create a subject, choose whether it's graded (Swiss scale 1–6, any two decimals like 4.12) or **pass/fail**, and enter its credits (1.5 works too). Add the grade or the result once you have it, in the subject's edit window. Averages are weighted by credits. Pass/fail subjects count towards your credits but not your average, and credits only count as earned once a subject is passed (4.0 or more).
- **See where you're falling behind.** Each semester's tab has an activity grid with one square per day, from the first day of the semester to your last exam. The more of that day's lectures and exercise sessions are done, the fuller its square, so open days stand out. Days with nothing planned count as done, so a finished semester is all green. Hover a day to see how far along each subject is.

![A semester's subjects with their credits and results, and the activity grid with one subject's progress on a day](https://raw.githubusercontent.com/Silvaan09/study-planner/v2.2.0/docs/screenshots/semester-activity.png)

- **Restore a backup.** **Settings → Data & backups** now lists your backups (daily, made by you, before an upgrade). Restore one with a click, or restore a backup file from somewhere else. Your current data is backed up first, so a restore can always be undone.
- **Start with Windows.** Turn it on in **Settings → Startup** and Study Planner opens minimized in the taskbar when you sign in.
- **Opens on today's semester.** The app now always starts on the semester you're in today, including its exam study period. During exam season it opens on the current study week, not the last week of lectures.
- **Quieter timetable.** Hovering a lecture, exercise or deadline no longer shows instructions like "Drag to another day…", and the legend's explanations in brackets are gone. **Manage subjects** shows each subject's credits and result next to its name, and its subtitle is just the semester's name.
- Database schema v10 (new columns for a subject's assessment, credits and result). Existing data is kept; a backup is made automatically before the upgrade. After updating, older app versions can no longer open the database.
- Development: the service, the timetable view and the dialogs are split into smaller files (`src/main/service/`, `src/renderer/views/timetable/`, `src/renderer/dialogs/`) with no change in behaviour. The demo data has two finished semesters with results. Tests: backups and restoring, grades, the startup semester, the activity grid, credits and results, and the v10 upgrade.
- Claude config: `CLAUDE.md` says to ask questions until a request is completely clear, and to present the plan before implementing.

## 2.1.1 — 2026-11-08
- **Study weeks follow the semester.** The exam study period now starts on the Monday after the semester's last week, so study weeks and semester weeks never overlap. It runs until your last exam, as before.
- **Calmer timetable header.** The study days no longer each carry an "Exam study" label. Their violet tint and the week's title ("Exam study week 1 of 7") show it.

## 2.1.0 — 2026-11-08
- **Exam study period.** Once the lectures are over, the timetable marks the time until your last exam: every day from the day after the last lecture until the last exam gets a violet tint and an "Exam study" label, so those weeks look different from the semester and from the crossed-out weeks after it. The week's title says which study week it is ("Exam study week 2 of 8"), the week picker lists the study weeks after the semester, and the Today page tells you when you're in it. It's worked out automatically from your lectures and exams and updates when they change. Plan your revision there like in any other week.
- **Deadlines without work sessions.** An exercise or task can now have only a deadline, for things like signing up for something, where there's nothing to plan time for. In the exercise window, set a deadline and remove all planned days, or double-click empty space in the timetable's "Due" row to create one on that day. It only shows on its deadline; click its flag once it's dealt with.
- Development: the demo data has a deadline-only exercise and task; tests for both features and the database upgrade.

## 2.0.0 — 2026-11-06
- **Themes.** Choose how Study Planner looks in **Settings → Appearance**: **Paper**, a warm light theme like a notebook page; **Slate**, the blue-grey dark look you know (still the default); or **Obsidian**, near-black and calm, where only your subjects bring colour. The app opens in your theme straight away, title bar included.

![Settings → Appearance with the three themes](https://raw.githubusercontent.com/Silvaan09/study-planner/v2.0.0/docs/screenshots/appearance.png)

![The timetable in Paper](https://raw.githubusercontent.com/Silvaan09/study-planner/v2.0.0/docs/screenshots/theme-paper.png)

![The timetable in Obsidian](https://raw.githubusercontent.com/Silvaan09/study-planner/v2.0.0/docs/screenshots/theme-obsidian.png)

- **Pictures in "What's new".** Release notes can now show screenshots, like the ones above. Click one to see it full size.
- README: themes in the features list, with screenshots of Paper and Obsidian.
- Tests: themes (`tests/themes.test.ts`), images in release notes (`tests/release-notes.test.ts`).
- Claude config: `CLAUDE.md` describes the themes and how to put screenshots into release text.

## 1.11.2 — 2026-11-06
- Double-clicking an exercise card in the timetable's "To do" row (for example clicking its status circle twice quickly to go from not started to done) no longer opens the "New exercise" window. Double-clicking empty space in the row still does.
- Clicking an exercise's status circle several times quickly now steps through every status: a double click takes it from not started straight to done. Before, the second click was lost while the first one was still being saved, so it stayed in progress. The circle also changes the moment you click it.

## 1.11.1 — 2026-10-31
- **You can see the update being installed.** After "Restart & update", the app says it's installing the new version, then the installer's progress window shows how far it is, and the new version opens by itself when it's done. Before, it installed invisibly for several seconds, and opening the app during that time gave an error. Updates don't ask any of the installer's questions (like who to install for) and don't need a click on Finish. Closing the app with an update waiting still installs it quietly in the background.
- This applies to updates from this version on: the update *to* 1.11.1 still installs the old, quiet way.

- **What's new.** The first time you open the app after an update, it shows what changed in a "What's new" window: the text of that version's release on GitHub, with its headings, lists, bold text and links. The text is downloaded together with the update, so it's there even if you're offline when you restart; if it can't be loaded, the version's changelog entry is shown instead. It appears once per version, and you can open it again in **Settings → Updates → What's new**. Links open in your browser.
- Manage subjects: a lecture with its own dates shows them under its title. Before, the dates squeezed the title so much that it wrapped letter by letter.
- README: all screenshots retaken (search button in the sidebar, current demo data), and a shorter, punchier features list.
- Claude config: `CLAUDE.md` now says that GitHub release text always comes with the list of files to attach (installer, blockmap, `latest.yml`), which auto-update needs, and that the text has to work in the app's "What's new" window too.
- Development: `npm run release` leaves the development, test, README and Claude-config points out of the release text.

## 1.10.0 — 2026-10-30
- **Breaks and holidays.** Add your semester's breaks (e.g. the autumn break) and single holidays, and no lectures take place on those days: they're not on the timetable, don't count as missed and don't break your streak. Exercises, tasks and exams stay where they are. Add them in **Edit semester → Breaks & holidays**, or right-click a day's header in the timetable ("Add a break or holiday…"). Break days are hatched in the timetable with the break's name above them, the week picker and the week's title name the break, and the Today page says when today is a holiday. Deleted breaks go to the trash like everything else.
- **Lectures with their own dates.** Every lecture now has a first and last lecture date. They're the semester's start and end unless you change them, so a course that starts in week 3 or ends halfway through the semester only appears in those weeks. Lectures without their own dates still follow the semester when its dates change. Manage subjects shows a lecture's dates when they differ from the semester's.
- **Search (Ctrl+K).** Click "Search" at the top of the sidebar, or press Ctrl+F (or Ctrl+K), to find exercises and tasks (also by their description and checklist steps), lectures, exams, breaks, subjects and pages. Enter opens the result. Shift+Enter shows it in the timetable instead. Case and accents don't matter, and "sheet 3" finds "Sheet 03".
- **Automatic updates.** The app looks for a new version on GitHub when it starts and every few hours. It downloads the new version in the background and installs it when you close the app. Settings → Updates shows the state, has a "Check for updates" button, and once an update is downloaded offers "Restart & update" (also shown in the sidebar). Your data is kept. Updates only work from this version on, so install 1.10.0 by hand once.
- **The window reopens the way you left it.** Close the app maximized and it starts maximized again; close it as a smaller window and it comes back with the same size and position. The first start (and any start without a remembered window) opens maximized. If you close it while it's minimized to the taskbar, it reopens as it was before you minimized it. If the remembered position is no longer on any screen (e.g. a monitor was unplugged), the window opens centred instead.
- The personal tasks' subject now shows exactly the name you give it (in the sidebar, Manage subjects and search), without "tasks" added: name it "Personal" and it says "Personal".
- Pressing Esc with two dialogs open (e.g. Breaks & holidays opened from Edit semester) now closes only the top one.
- The installer is now called `Study-Planner-Setup-<version>.exe` (no spaces), so the file uploaded to a GitHub release keeps the name the updater looks for.
- Database schema v8 (new `lectures.start_date`/`end_date` columns and a `semester_breaks` table). Existing lectures keep running all semester. Existing data is kept; a backup is made automatically before the upgrade. After updating, older app versions can no longer open the database.
- Development: `npm run release` publishes the built installer, its blockmap and `latest.yml` as a GitHub release, with the changelog entry as notes. The demo data has an autumn break (week 7) and an "Exam Revision" lecture in the last five weeks. Tests: lecture dates, breaks and the v8 migration (`tests/service.test.ts`), search ranking (`tests/search.test.ts`), the remembered window (`tests/window-state.test.ts`).

## 1.9.0 — 2026-10-26
- **Each session on its own.** An exercise planned on several days now has a separate progress for each day: checking off Tuesday's session leaves Thursday's not started. The exercise itself keeps its own status: in progress once you start any session or checklist step, and **done once every session is checked off, or every step of its checklist** (with a deadline, the deadline card then says "ready to hand in"). Checking off a session of an exercise that's already done keeps it done; reopening a session or unticking a step makes it in progress again. With a single planned day, the day and the exercise are the same thing.
- Right-click a card in the "To do" row to set "This session" or the "Whole exercise". Setting the whole exercise (editor, Outstanding, handing in): Done ticks off every session, Not started clears them, In progress leaves them as they are. Dragging a session to another day keeps its progress; dropping it onto another session of the same exercise combines them.
- Ticking the last checklist step now finishes the exercise straight away (with a ding and Undo) instead of offering a "Mark done" button.
- The week counters in the timetable header and the week picker, celebrations and the streak count each planned day of an exercise ("9/12 exercises"), so a week is complete once its own sessions are done, even if the exercise continues the next week. The Today page's "To do today" checks off today's session.
- **Personal tasks.** Add to-dos that don't belong to a subject: in the exercise editor, pick "No subject · Personal" as the subject. They work like exercises: planned days, optional deadline, checklist, recurring series, Today page, Outstanding and the trash. They're listed under **Personal tasks** in the sidebar (click it to see only your tasks) and get their own card in Manage subjects, where you can rename or recolour them. They can't have lectures or exams.
- **Swipe between weeks.** Swipe left or right with two fingers on the trackpad: the timetable follows your fingers, with the neighbouring week coming in from the side (showing the same hours). Nothing is decided while your fingers stay on the trackpad, even if you pause and then carry on; when you lift them it glides to a week: the one you're swiping towards once a quarter of it is in view, otherwise back. Let go while still moving fast (a flick) and it goes straight on to the next week; it only counts as a flick once you actually let go, never while your fingers are still on the trackpad. One swipe never moves more than one week, however fast. Swipes right after each other each count (two quick flicks move two weeks), even while the previous one is still gliding. A week picked with the arrows, the keyboard or the week picker slides in from the side (not with reduced motion turned on in Windows).
- Exercise editor: no hint under an empty deadline field any more. Outstanding: shorter subtitle.
- Database schema v6 and v7 (new columns `exercise_plan_dates.status` and `subjects.personal`). Every session starts with its exercise's current status, except that a started exercise with several planned days keeps its "in progress" but its days start as not started; every semester gets its "Personal" subject. Existing data is kept; a backup is made automatically before the upgrade. After updating, older app versions can no longer open the database.
- README: features list and all screenshots updated.
- Tests: the swipe rules (where a swipe lands, flicks, quick swipes adding up, one week per swipe) have their own tests (`tests/swipe.test.ts`).
- Development: the demo data has three personal tasks, and the sessions of started exercises follow the day (past sessions done, the last one in progress). If you ran a 1.9.0 build from earlier today, its schema v6 copied "in progress" into every day of a started exercise; v7 resets those days to not started (a day you set to in progress yourself since then is reset too).

## 1.8.0 — 2026-10-12
- **Exercises without a deadline.** Leave the deadline empty (or clear it with the × in the deadline field) and the exercise only appears on its planned days in the "To do" row, with nothing in the "Due" row. There is nothing to hand in, so it is finished once it's Done; if it isn't done by the end of its last planned day it shows up as overdue (Today page, Outstanding, timetable). A recurring series can go without a deadline too, and adding one later for the whole series places it at the same point in every occurrence.
- **Drag deadlines.** Deadline cards in the timetable's "Due" row can now be dragged to another day, just like the cards in the "To do" row, including holding them at the left or right edge to move into another week. A deadline can't be put before a day the exercise is planned for. It moves that one exercise only (in a series, the others keep theirs), with Undo.
- Today page: when the next exam is today, the countdown says "Today" followed by the exam's name, without "until".
- Database schema v5 (`exercises.deadline_date` may now be empty). Existing data is kept; a backup is made automatically before the upgrade. After updating, older app versions can no longer open the database.
- Development: the demo data has three reading assignments without a deadline (one done, one overdue, one upcoming).

## 1.7.0 — 2026-09-30
- Timetable: drag an exercise from the "To do" row and hold it at the left or right edge of the timetable to switch to the previous or next week, then drop it on a day there. Keep holding to go further, one week every 0.7 s. While you drag, the edges show an arrow that fills up until the week switches.
- Timetable: with nothing planned or due, the "To do" and "Due" rows are now the same height.
- Tests: a new test checks that an unfinished today (nothing done yet, or only part of it) keeps your streak, and that only unfinished earlier days break it.

## 1.6.0 — 2026-09-30
- **Done and handed in are now separate.** Ticking off an exercise on a day you planned to work on it (the "To do" row, the Today page's "To do today") only marks the work as **Done**; its deadline card in the "Due" row stays open, turns green and says "Done · ready to hand in". Click the flag on the deadline card when you've actually submitted it: that marks it **Handed in** (with Undo), and clicking the check mark again takes the hand-in back while keeping the work done. Handing in also marks the work done.
- The exercise editor, the right-click menu on exercise cards and the Outstanding list offer four states: Not started, In progress, Done, Handed in. "Completed" is now called "Done".
- Overdue, "Due in the next 7 days" and the Outstanding list go by handing in: an exercise stays there until it's handed in. On the Today page, the circle in "Due in the next 7 days" goes one step further (Done → Handed in), and the check in "Overdue" hands the exercise in. Week progress, celebrations and the streak still go by the work (Done), since they're about the days you planned.
- Manage subjects: handed-in exercises show a flag icon and are struck through; done ones show a check.
- Database schema v4 (new column `exercises.handed_in`). Exercises you had already completed count as handed in, so nothing reappears as outstanding. A backup is made automatically before the upgrade; after updating, older app versions can no longer open the database.
- README: all screenshots retaken (the demo essay is now done but not handed in yet).

## 1.5.0 — 2026-09-29
- New **Today** page (first entry under Planning): your streak, how much of today is done, overdue exercises and missed lectures, and the countdown to your next exam at the top; below it the lecture happening now or coming up next, today's schedule (check lectures off right there), the exercises planned for today (with their checklists), everything due in the next 7 days, and all upcoming exams. Focusing a subject in the sidebar filters it too.
- **Streak**: the number of days in a row on which you completed every lecture and every exercise planned for that day. Days with nothing scheduled are skipped, and today only counts once it's done, so an unfinished today never breaks it.
- **Exams**: every subject card in Manage subjects has an Exams section for midterms, endterms, finals and other exams, with date, optional time and room, notes, and a countdown ("in 5 weeks, 1 day", amber in the last week, red on the day). Exams also appear in the timetable's "Due" row and on the Today page. Deleted exams go to the trash like everything else.
- **Checklists**: split an exercise into steps in the exercise editor (Enter adds the next step). Planned timetable cards show the progress (e.g. 2/5); click it to tick steps without opening the editor. The Today page shows the steps of today's exercises, and ticking a step starts a not-started exercise. When every step is done, a toast offers to mark the exercise completed. In a recurring series every occurrence gets the steps; editing them for "This & following" or the whole series keeps each occurrence's ticks and asks before replacing steps you changed on single occurrences.
- Fix: switching weeks in the timetable no longer flashes an empty grid before the new week appears.
- Database schema v3 (new tables `exams` and `exercise_checklist_items`). Existing data is kept; a backup is made automatically before the upgrade. After updating, older app versions can no longer open the database.
- README: all screenshots retaken, plus new ones of the Today page (`docs/screenshots/today.png`) and the subject focus (`docs/screenshots/subject-focus.png`); the features list mentions the Today page, exams, checklists, subject focus and the check-off sound.
- Development: `npm run seed-demo -- <empty folder>` fills a test data folder with a realistic demo semester (4 subjects, 12 weekly lectures, recurring and one-off exercises, some with checklists, 5 exams, completion matching the current date, a few missed and overdue items). Refuses the real data folders and folders that already contain a database.

## 1.4.0 — 2026-09-28
- Subjects: every exercise is now listed on its subject card and opens the exercise editor when clicked. Click an exercise series to expand it and see its occurrences; standalone exercises are listed directly below the series. Each row shows the exercise's status and deadline.
- New date picker in the app's own style, replacing the standard Windows one everywhere: semester start/end, the exercise's planned days and deadline, and the timetable's "Go to date" button. Dates read like "Fri 2 Oct 2026". The calendar scrolls freely, one week per mouse-wheel notch (the month title follows along and the 1st of each month is labelled); the ↑ ↓ buttons glide exactly one month, with the week of the 1st at the top, and clicking the month title jumps to any month or year; days you can't pick (e.g. after the deadline) are greyed out; "Today" / "This week" scrolls back to today without closing the calendar. In the exercise editor the calendar shows the other planned days (blue dots) and the deadline (red dot). The timetable's calendar highlights the week you're looking at and tints the semester's days. Keyboard: arrow keys, Page Up/Down for months, Enter to pick, Esc to close.
- Small icon buttons (arrows, edit/delete pencils, close crosses) now have their icon exactly centred.
- A soft "ding" plays whenever you check off a lecture or exercise (timetable and Outstanding list); finishing all lectures, all exercises or the whole week adds a short rising chime to the celebration. Turn it off in Settings.
- Redesigned sidebar: **Planning** (Timetable, Outstanding), **Subjects** (your subjects, then "Manage subjects"), and Trash and Settings at the bottom. "Data & backups" moved into the new **Settings** page, next to the sound switch.
- Click a subject in the sidebar to focus on it: the timetable greys out everything from other subjects, the Outstanding list shows only that subject, and "Manage subjects" fades the other cards. Click it again, or the × on the subject pill in the page header, to show everything (switching semesters also shows everything again).
- The timetable legend (lecture, completed, missed, to do, deadline) is now behind the ⓘ button in the timetable's top-left corner.

## 1.3.1 — 2026-09-28
- Timetable: when you switch weeks, it scrolls so that as many lectures as possible are fully visible, instead of always starting at 08:00. If everything fits from 08:00 on, it still starts there, so similar weeks keep the same position. Checking off a lecture no longer moves the view.

## 1.3.0 — 2026-09-28
- Celebrations: completing the last lecture of a week shows "All lectures done" with a burst of confetti, completing the last exercise planned in a week shows "All exercises done", and when nothing in the week is left the whole week gets a bigger "Week complete!" confetti shower. A week without exercises (or without lectures) counts as complete as soon as the other part is done. Works from the timetable (clicks and right-click menus) and the Outstanding list; the overlay disappears after a few seconds and never blocks clicks. With reduced motion enabled in Windows, only the message is shown.
- The timetable header's lecture/exercise counters and the celebrations share one definition: exercises count toward the weeks they are planned in.
- Week dropdown in the timetable header: each week shows whether it is completed, in progress or not started (hover for the numbers). It opens with the mouse or the keyboard (↑ ↓ Enter, Esc to close).
- The calendar button next to it is now a regular button: the icon is centred and clicking anywhere on the button opens the date picker.
- Fix: after switching weeks, the timetable could open scrolled too far down, hiding early lectures under the header rows.
- README: all screenshots retaken with the current version, plus a new one of the "Week complete!" celebration (`docs/screenshots/week-complete.png`).

## 1.2.1 — 2026-09-28
- Timetable: clicking the flag on a deadline card checks the exercise off (with Undo); clicking the check mark again reopens it as "In progress". Clicking elsewhere on the card still opens the editor.
- Licensed under MIT (`LICENSE`).
- README rewritten as a GitHub landing page with screenshots (`docs/screenshots/`); technical details live in CLAUDE.md.
- `.gitignore` extended (local env files, personal Claude settings, editor/OS files, stray database backups).
- Claude docs hook: also checks that `CHANGELOG.md` has an entry for the current version (and no longer treats a version bump as outdated docs).

## 1.2.0 — 2026-09-27
- Exercises can be planned on several days. In the exercise dialog, add or remove days, or use "Every <weekday> until the deadline". For recurring exercises the pattern repeats in every occurrence (e.g. due every second Friday, planned every Thursday).
- The timetable shows the exercise on each planned day ("Session 1 of 2"). Dragging a card moves only that session; dropping it on a day that is already planned combines the two.
- Series edits apply a changed planned-days pattern to each affected occurrence at the same place in its cycle.
- The Outstanding list shows all planned days of an exercise.
- Database schema v2 (new table `exercise_plan_dates`). Existing exercises keep their planned date; a backup is made automatically before the upgrade. After updating, older app versions can no longer open the database.

## 1.1.1 — 2026-09-27
- Outstanding: the "open exercises" count only includes exercises planned for today or earlier, or due within the next 7 days. The list itself still shows every uncompleted exercise.
- Build: `npm run dist` removes installers of older versions from `release/` after a successful build.

## 1.1.0 — 2026-09-27
- Dark theme throughout, including the window title bar and dropdowns.
- Exercise and deadline cards in the timetable show the subject name.
- Long titles wrap instead of being cut off. Days with lectures side by side get extra width, and hovering a lecture shows all its text.
- Lecture cards are top-aligned, with the completion check mark in the top-right corner.
- Day columns line up exactly between the header, the exercise rows and the lecture grid; the header stays pinned while scrolling.
- Saturday and Sunday share a weekend tint. Today is marked in the header instead of tinting the whole column.
- Removed the "Not completed" label from lectures.
- The timetable shows the hours up to 20:00 (grid runs until 21:00) by default.

## 1.0.0 — 2026-09-27
- First release: semesters, subjects, weekly lectures with per-week completion, exercises with planned dates and deadlines, recurring exercise series with per-occurrence edits, outstanding list, trash, local SQLite database with migrations and automatic backups.
