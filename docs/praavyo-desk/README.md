# Praavyo Desk

Praavyo's own daily post for students of Grades 7 to 10, under the name **Praavyo Desk**. It is never a student, and no student account is made for it.

| Batch | Days | State |
| --- | --- | --- |
| [Posts 1 to 30](posts-01.md) | 30 | Written 2026-12-26, waiting for the owner to read |
| [AI, values and motivation](posts-02-life.md) | 15 | Written 2026-12-26, waiting for the owner to read |
| [Quotes 1 to 32](quotes-01.md) | 32 | Written 2026-12-27; they wait as posters in Super Admin, and only those the owner marks good are shown |
| Lessons: [ladder](../../desk-studio/films/ladder/words.json), [moon](../../desk-studio/films/moon/words.json), [Arniko](../../desk-studio/films/arniko/words.json) | 3 | Made 2026-12-27; they wait in Super Admin, Learn with video |

In Super Admin the desk has three sections. **Students reply**: posts with Write yours. **Motivation**: quotes as pictures and films, which ask for nothing. **Learn with video**: short lessons with questions; once good, they stay on the student's Learn screen.

Three posts come out a day: motivation at 7, a lesson at 13 and one that students reply to at 18, Nepal time. If one kind has run out, the kind with the most left takes its place. For 24 hours a post is on the Wall, in one of three cards (Learn with video, Motivation, Students reply); after that it stays in Learn. A tap opens a card over the whole screen; the next post is a swipe away.

Videos are made in `desk-studio` (its README explains how), apart from the app. The app keeps only their code, a few kilobytes, and draws them when someone presses play.

[The contest message for schools](contest-message.md) invites real students to write.

| Day of the week in a batch | Column |
| --- | --- |
| 1 | Word of the Day |
| 2 | Science Corner |
| 3 | Riddle Time |
| 4 | Know Nepal |
| 5 | Finish the Story |
| 6 | Study Smart |
| 7 | Poem of the Week |

Mixed in every second or third day: AI and You, Living Together, You Can Do It.

In the app: Super Admin > **Praavyo Desk** adds the ready posts and turns the desk on or off. After a new batch, run `node scripts/maintenance/desk-posts.mjs`.
