# Connections: the plan

Status: step 1 is built (2027-01-02), except opening the older profiles, which waits for the owner. Steps 2 to 4 are not built. What is missing today is in the [list](follow-and-profile-list.md); the numbers in brackets below point to it.

## The vision

Every student has an open profile, can follow anyone, and always knows who follows them. All of it is in **one place, called Connections**.

Today the parts exist, but they are scattered: Follow is on one page, the answers are inside Messages, search is a third place, and no number is shown anywhere.

## Three words, always with the same meaning

| Word | Meaning |
| --- | --- |
| **Follow** | I want to see this person's work. One tap, counts at once, nobody has to accept. |
| **Follower** | Somebody who follows me. |
| **Connected** | We follow each other. |

## Where each thing lives

| Place | What is there |
| --- | --- |
| **Connections > New** | Who followed me and waits for an answer: Follow back, or Not now. "Not now" only takes them off this list; they stay a follower |
| **Connections > Followers** | Everyone who follows me. Three dots: Remove, Block, Report |
| **Connections > Following** | Everyone I follow, with a way to stop |
| **Connections > Find** | Search by name, whole ID or part of it, and people I may know, with the reason |
| **Every profile** | Followers and following under the name; a tap opens the list. One button: Follow, Following or Follow back |
| **Wall** | Follow beside the writer's name. The name opens the profile |
| **Messages** | Only chats. The follow questions move out of it |

On a phone, Connections is in the bottom bar for students without a school. Students in a school have My School there, so they open Connections from More, from the numbers on their profile, or from an alert. On a laptop it is in the top bar for everyone.

## The rules

1. Profiles are open to everyone signed in to Praavyo by default. Whoever chose "Only me" stays closed. The internet and Google stay a separate choice, with a parent's yes for students in a school.
2. Anyone can follow anyone with an open profile: every grade, with or without a school. Teachers, schools and organisations can be followed from step 4.
3. Everyone sees the two numbers. People who are signed in can open the lists; someone with a closed profile is counted but not named.
4. Not now, Remove and Block are never told to the other person. After Block, the two cannot find or follow each other.
5. **Messages do not open wider.** Students without a school: only when connected, from Grade 6, and in the same grade group. Students in a school: with their own grade, as today. Most students are children; following a person is harmless, a stranger writing to them is not.
6. Marks, phone number and address are never on a profile.
7. New followers are collected into one alert, quiet from 20:00 to 7:00.

## Build steps

Each step is complete, tested and live before the next one starts.

| Step | What the student notices | What is built |
| --- | --- | --- |
| **1. Open and findable** | "I can find my friend by ID" | Open by default, an ID for everybody, search by part of an ID, a clear answer for a closed profile, new words on the privacy page (1.1 to 1.4, 2.1 to 2.5) |
| **2. Connections** | "I see who follows me and answer" | The Connections screen with four tabs, numbers on every profile, free following for all students, Block and Report (3.1, 3.2, 3.7 to 3.10, 3.12, 4.1) |
| **3. The Wall** | "I follow from the Wall, and see my people first" | Follow on each piece of writing, names open profiles, writing by people I follow first, a visitor's Follow button leads to signing in (3.3 to 3.6, 3.11) |
| **4. Everyone else** | "I follow my school and my teacher" | Follow teachers, schools and organisations; people in common; search for teachers, schools and organisations; Share on a profile (2.6, 3.13, 4.2, 4.3) |

## For the builder

- Today one `StudentTie` row stands for two people. Replace it with one row for each direction: who, whom, when, and when it was answered. A separate row for a block. "Connected" is two rows.
- Carry over every existing follow. An old "Not now" becomes an answered follow, not a block. Chats of people who both follow keep working.
- `mayWrite` keeps its own check of level and school. It must never read "connected" alone.
- Numbers are counted from the rows, with an index for each direction.
- Opening existing profiles changes live data: students are told first, then it runs once, only where nothing was ever chosen (`chosenAt` empty). The notice and the run each need the owner's yes.
- Tests: each rule above, the carry-over, and the screens at 360 px.
