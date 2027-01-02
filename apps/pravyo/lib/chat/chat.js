import mongoose from "mongoose";
import { sendAccountPush } from "@pravyo/platform/webPush";
import { mayWriteToOthers } from "@pravyo/core/gradeLevels";
import { getEquivalentGradeValues, normalizeGradeValue } from "@/lib/academics/schoolGrades";
import { runAfterResponse } from "@/lib/infrastructure/afterResponse";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { publishRealtimeEvent } from "@/lib/infrastructure/realtimeBus";
import { upsertNotifications } from "@/lib/notifications/trainingNotifications";
import { nepalHour } from "@/lib/shared/nepalTime";
import { notifyAdminsOfReportedMessage } from "@/lib/notifications/adminNotifications";
import { buildEventStudentLookupForSession } from "@/lib/students/studentIdentity";
import { REPORT_REASONS, checkOwnWords } from "@/lib/writing/kindWords";
import { sharedWritings } from "@/lib/writing/readable";
import Chat from "@/models/Chat";
import ChatMessage from "@/models/ChatMessage";
import ChatRule from "@/models/ChatRule";
import Student from "@/models/Student";
import { MESSAGES_PATH, MOST_A_MINUTE, MOST_GROUPS, MOST_LETTERS, NAME_LETTERS, chatChannel, classKey, isUnread, maySee, pairKey, whoRings, whyNotWrite } from "./chatRules";
import { PRAAVYO_HOUSE, namesOtherApp } from "./followRules";
import { circleAlone } from "./follows";

const text = (value) => String(value?._id || value || "");
const firstName = (name) => String(name || "").trim().split(/\s+/)[0];
const isId = (value) => /^[a-f0-9]{24}$/i.test(String(value || ""));
const GONE = () => new APIError("This chat is not here any more.", 404, "NOT_FOUND");
const PAGE = 50;

/**
 * The signed-in student, and everyone in the same grade of the same school
 * today. Without a school: the students who follow each other, with Praavyo in
 * the place of the school.
 */
async function circleOf(session) {
  const me = await Student.findOne(buildEventStudentLookupForSession(session)).select("name grade school status").lean();
  const alone = me?.status === "INDEPENDENT";
  if (!me?.grade || !(alone || (me.school && me.status === "ACTIVE"))) throw new APIError("Messages are for students of a school.", 403, "FORBIDDEN");
  if (!mayWriteToOthers(me.grade)) throw new APIError("Messages are for Grade 6 and above.", 403, "TOO_YOUNG");
  if (alone) return { me: { ...me, school: PRAAVYO_HOUSE, alone }, ...await circleAlone(me) };
  const rows = await Student.find({ school: me.school, status: "ACTIVE", isDeleted: { $ne: true }, grade: { $in: getEquivalentGradeValues(me.grade) }, _id: { $ne: me._id } })
    .select("name").sort({ name: 1 }).lean();
  return { me, mates: new Map(rows.map((row) => [text(row), row.name])) };
}

/** For the Message button on a profile: { why }, or null when the reader is no student with messages. */
export async function messageState(session, them, connected) {
  if (session?.user?.role !== "STUDENT") return null;
  const me = await Student.findOne(buildEventStudentLookupForSession(session)).select("grade school status").lean();
  return me && ["ACTIVE", "INDEPENDENT"].includes(me.status) ? { why: whyNotWrite(me, them, connected) } : null;
}

/** The school's decision, for this student: { off, until }. */
async function ruleFor(me) {
  const rule = await ChatRule.findById(me.school).lean();
  const pause = rule?.paused?.find(({ student, until }) => text(student) === text(me) && until > new Date());
  return { off: Boolean(rule?.off), until: pause?.until || null };
}

const myChats = (me) => Chat.find({ $or: [{ key: classKey(me) }, { members: me._id }], school: me.school }).sort({ "last.at": -1, createdAt: -1 }).limit(200).lean();

/** How many chats have something new: the number on the menu. */
export async function unreadChats(session) {
  const { me, mates } = await circleOf(session);
  const [rule, chats] = await Promise.all([ruleFor(me), myChats(me)]);
  return rule.off ? 0 : chats.filter((chat) => maySee(chat, me, mates) && isUnread(chat, me, mates)).length;
}

const nameOf = (chat, me, mates) => {
  if (chat.kind === "CLASS") return `${normalizeGradeValue(me.grade)} class`;
  return chat.kind === "GROUP" ? chat.name : mates.get(chat.members.map(text).find((one) => one !== text(me)));
};
const membersNow = (chat, me, mates) => (chat.kind === "CLASS" ? [...mates.keys()] : chat.members.map(text).filter((one) => mates.has(one)));

function rowOf(chat, { me, mates }) {
  const by = text(chat.last?.sender);
  // The last words of someone who left the class are not shown.
  const last = chat.last && (by === text(me) || mates.has(by)) ? chat.last : null;
  return {
    id: text(chat),
    kind: chat.kind,
    name: nameOf(chat, me, mates),
    person: chat.kind === "PAIR" ? chat.members.map(text).find((one) => one !== text(me)) : "",
    people: membersNow(chat, me, mates).length + 1,
    unread: isUnread(chat, me, mates),
    last: last && { text: last.text, at: last.at, by: by === text(me) ? "You" : chat.kind === "PAIR" ? "" : firstName(mates.get(by)) },
  };
}

/** The list of chats, the class first, and the classmates one can write to. */
export async function chatList(session) {
  const circle = await circleOf(session);
  const { me, mates } = circle;
  const alone = Boolean(me.alone);
  const rule = await ruleFor(me);
  if (rule.off) return { off: true, alone, chats: [], classmates: [] };
  const key = classKey(me);
  if (!alone) await Chat.updateOne({ key }, { $setOnInsert: { key, kind: "CLASS", school: me.school, reads: {} } }, { upsert: true });
  const chats = (await myChats(me)).filter((chat) => maySee(chat, me, mates));
  // A pair that nobody wrote in yet is only a name; the classmates list has it.
  const rows = chats.filter((chat) => chat.kind !== "PAIR" || chat.last).map((chat) => rowOf(chat, circle));
  return {
    off: false,
    alone,
    until: rule.until,
    chats: [...rows.filter(({ kind }) => kind === "CLASS"), ...rows.filter(({ kind }) => kind !== "CLASS")],
    classmates: [...mates].map(([id, name]) => ({ id, name })),
    followers: circle.followers || [],
  };
}

/** One chat this student may use now, with what the rules need. */
async function chatFor(session, id) {
  if (!isId(id)) throw GONE();
  const circle = await circleOf(session);
  const [chat, rule] = await Promise.all([Chat.findById(id).lean(), ruleFor(circle.me)]);
  if (rule.off) throw new APIError("Messages are turned off.", 403, "OFF");
  if (!chat || !maySee(chat, circle.me, circle.mates)) throw GONE();
  return { ...circle, chat, rule };
}

/** Why this student cannot write here, or "". */
function stopped({ chat, me, mates, rule }) {
  if (rule.until) return "PAUSED";
  const blockers = (chat.blockedBy || []).map(text);
  if (blockers.includes(text(me))) return "I_BLOCKED";
  if (blockers.length) return "BLOCKED";
  return membersNow(chat, me, mates).length ? "" : "ALONE";
}

/** One chat with its latest messages. Opening it marks it read. */
export async function openChat(session, id, { take = PAGE } = {}) {
  const context = await chatFor(session, id);
  const { chat, me, mates, rule } = context;
  const most = Math.min(500, Math.max(PAGE, Number(take) || PAGE));
  const now = new Date();
  const people = [me._id, ...[...mates.keys()].map((one) => new mongoose.Types.ObjectId(one))];
  const [rows] = await Promise.all([
    ChatMessage.find({ chat: chat._id, status: "SHOWN", sender: { $in: people } }).sort({ createdAt: -1 }).limit(most + 1).lean(),
    Chat.updateOne({ _id: chat._id }, { $set: { [`reads.${text(me)}`]: now } }, { timestamps: false }),
  ]);
  // Praavyo's house is no school: without one, a student reads what is public.
  const shared = await sharedWritings({ school: me.alone ? null : me.school }, rows.filter(({ writing }) => writing).map(({ writing }) => writing));
  return {
    ...rowOf(chat, context),
    alone: Boolean(me.alone),
    stopped: stopped(context),
    until: rule.until,
    owner: text(chat.owner) === text(me),
    members: chat.kind === "GROUP" ? membersNow(chat, me, mates).map((one) => ({ id: one, name: mates.get(one), owner: text(chat.owner) === one })) : [],
    canAdd: chat.kind === "GROUP" ? [...mates].filter(([one]) => !chat.members.map(text).includes(one) && !(chat.left || []).map(text).includes(one)).map(([one, name]) => ({ id: one, name })) : [],
    more: rows.length > most,
    messages: rows.slice(0, most).reverse().map((row) => ({
      id: text(row),
      text: row.text,
      ...(row.writing && { writing: shared.get(text(row.writing)) || { id: "" } }),
      createdAt: row.createdAt,
      mine: text(row.sender) === text(me),
      name: mates.get(text(row.sender)) || "",
      checked: Boolean(row.keptAt),
    })),
  };
}

/** Open screens look again. No words, and no names, travel with it. */
// `started` makes every screen of the school look; too many for all of Praavyo, where new chats come with the next look.
const tellScreens = (chat, started = false) => publishRealtimeEvent(chatChannel(chat.school), { chat: text(chat), started: started && text(chat.school) !== PRAAVYO_HOUSE });

async function ring({ chat, me, mates }) {
  const hour = nepalHour(new Date());
  // Phones stay quiet from 8 in the evening to 7 in the morning.
  if (hour < 7 || hour >= 20) return;
  const accountIds = whoRings(chat, membersNow(chat, me, mates));
  const where = chat.kind === "PAIR" ? "" : ` in ${nameOf(chat, me, mates)}`;
  await sendAccountPush({ role: "STUDENT", accountIds }, {
    notificationId: `chat-${text(chat)}`,
    title: `${firstName(me.name)} wrote${where || " to you"}`,
    // The words stay inside Praavyo: a locked phone may be in other hands.
    body: "Open Praavyo to read it",
    href: `${MESSAGES_PATH}?chat=${text(chat)}`,
    schoolId: text(chat.school),
  });
}

/** What the list shows under the name, after a message went away. */
async function refreshLast(chat) {
  const row = await ChatMessage.findOne({ chat, status: "SHOWN" }).sort({ createdAt: -1 }).lean();
  await Chat.updateOne({ _id: chat }, { $set: { last: row ? { message: row._id, sender: row.sender, text: row.text, at: row.createdAt } : null } }, { timestamps: false });
}

const wordsOr = (input, options) => {
  const { value, error } = checkOwnWords(input, options);
  if (error) throw new APIError(error, 400, "VALIDATION_ERROR");
  return value;
};

function mustWrite(context) {
  const reason = stopped(context);
  if (reason) throw new APIError(reason === "PAUSED" ? "Your messages are stopped for now." : "You cannot write here now.", 403, reason);
}

async function send(context, body) {
  const { me } = context;
  mustWrite(context);
  const words = wordsOr(body.text, { most: MOST_LETTERS, least: 1 });
  if (me.alone && namesOtherApp(words)) throw new APIError("Stay on Praavyo. Names of other chat apps are not allowed here.", 400, "VALIDATION_ERROR");
  await put(context, { text: words });
}

/** A piece of writing that everyone in the chat may read. */
async function share(context, { writing }) {
  mustWrite(context);
  const { me } = context;
  const found = isId(writing) && (await sharedWritings({ school: me.alone ? null : me.school }, [writing])).get(String(writing));
  if (!found) throw new APIError("This writing cannot be shared.", 404, "NOT_FOUND");
  await put(context, { text: "Shared a piece of writing", writing });
}

async function put(context, content) {
  const { chat, me, mates } = context;
  const lately = await ChatMessage.countDocuments({ sender: me._id, createdAt: { $gt: new Date(Date.now() - 60000) } });
  if (lately >= MOST_A_MINUTE) throw new APIError("You are writing very fast. Wait a minute.", 429, "TOO_FAST");
  const row = await ChatMessage.create({ chat: chat._id, school: chat.school, sender: me._id, ...content });
  await Chat.updateOne({ _id: chat._id }, {
    $set: { last: { message: row._id, sender: me._id, text: content.text, at: row.createdAt }, [`reads.${text(me)}`]: row.createdAt },
    // Whoever is not in the class any more is out of the group too.
    ...(chat.kind === "GROUP" && { $pull: { members: { $nin: [me._id, ...[...mates.keys()].map((one) => new mongoose.Types.ObjectId(one))] } } }),
  });
  await tellScreens(chat, !chat.last);
  runAfterResponse(() => ring(context).catch((error) => console.error("[chat] phones did not ring:", error.message)));
}

async function report({ chat, me, mates }, { messageId, reason }) {
  if (!REPORT_REASONS.includes(reason)) throw new APIError("Choose what is wrong.", 400, "VALIDATION_ERROR");
  const seen = [...mates.keys()];
  const row = isId(messageId) && await ChatMessage.findOneAndUpdate(
    { _id: messageId, chat: chat._id, status: "SHOWN", sender: { $in: seen }, keptAt: null },
    { $set: { status: "REPORTED", report: { by: me._id, reason, at: new Date() } } }, { new: true }
  ).lean();
  if (!row) throw new APIError("This message is not here any more, or it was checked already.", 409, "ALREADY_DONE");
  await refreshLast(chat._id);
  await tellScreens(chat);
  if (me.alone) return runAfterResponse(() => notifyAdminsOfReportedMessage({ id: text(row) }));
  runAfterResponse(async () => {
    try {
      await upsertNotifications([{
        targetRole: "SCHOOL_ADMIN", recipientUser: chat.school, school: chat.school, category: "GENERAL", priority: "ACTION",
        title: "A student reported a message", message: `${normalizeGradeValue(me.grade)}. It is hidden until you look at it.`,
        href: "/school/dashboard?tab=student-messages", entityId: text(row), dedupeKey: `chat-report:${text(row)}`, metadata: { kind: "reported-message" },
      }]);
      publishRealtimeEvent("school-notifications", { kind: "reported-message" });
    } catch (error) {
      console.error("[chat] the school was not told:", error.message);
    }
  });
}

async function takeBack({ chat, me }, { messageId }) {
  const done = isId(messageId) && await ChatMessage.updateOne({ _id: messageId, chat: chat._id, sender: me._id, status: "SHOWN" }, { $set: { status: "TAKEN_BACK" } });
  if (!done?.modifiedCount) throw new APIError("This message is not here any more.", 404, "NOT_FOUND");
  await refreshLast(chat._id);
  await tellScreens(chat);
}

const groupOnly = (context, mustOwn = true) => {
  if (context.chat.kind !== "GROUP") throw GONE();
  if (mustOwn && text(context.chat.owner) !== text(context.me)) throw new APIError("Only the person who made the group can do this.", 403, "FORBIDDEN");
};
/** The chosen people, all of them classmates. */
const chosen = (people, mates, left = []) => {
  const wanted = [...new Set((Array.isArray(people) ? people : []).map(String))];
  if (!wanted.length || wanted.some((one) => !mates.has(one))) throw new APIError("You cannot write to this student.", 400, "VALIDATION_ERROR");
  if (wanted.some((one) => left.map(text).includes(one))) throw new APIError("Someone you chose has left this group.", 409, "LEFT");
  return wanted;
};

async function addPeople(context, { people }) {
  groupOnly(context);
  await Chat.updateOne({ _id: context.chat._id }, { $addToSet: { members: { $each: chosen(people, context.mates, context.chat.left) } } });
  await tellScreens(context.chat, true);
}

async function removePerson(context, { person }) {
  groupOnly(context);
  if (!isId(person) || person === text(context.me)) throw GONE();
  await Chat.updateOne({ _id: context.chat._id }, { $pull: { members: person } });
  await tellScreens(context.chat, true);
}

async function rename(context, { name }) {
  groupOnly(context);
  await Chat.updateOne({ _id: context.chat._id }, { $set: { name: wordsOr(name, { most: NAME_LETTERS }) } });
  await tellScreens(context.chat);
}

async function leave(context) {
  groupOnly(context, false);
  const { chat, me, mates } = context;
  const next = membersNow(chat, me, mates)[0] || null;
  await Chat.updateOne({ _id: chat._id }, { $pull: { members: me._id }, $addToSet: { left: me._id }, ...(text(chat.owner) === text(me) && { $set: { owner: next } }) });
  await tellScreens(chat);
}

async function block({ chat, me }, on) {
  if (chat.kind !== "PAIR") throw GONE();
  await Chat.updateOne({ _id: chat._id }, { [on ? "$addToSet" : "$pull"]: { blockedBy: me._id } });
}

const ACTIONS = {
  SEND: send,
  SHARE: share,
  REPORT: report,
  TAKE_BACK: takeBack,
  ADD: addPeople,
  REMOVE: removePerson,
  RENAME: rename,
  LEAVE: leave,
  BLOCK: (context) => block(context, true),
  UNBLOCK: (context) => block(context, false),
};

export async function actInChat(session, id, body) {
  const act = Object.hasOwn(ACTIONS, body?.action) ? ACTIONS[body.action] : null;
  if (!act) throw new APIError("Choose what to do.", 400, "VALIDATION_ERROR");
  await act(await chatFor(session, id), body);
}

/** Opens the chat with one classmate, or makes a group. Gives back its id. */
export async function startChat(session, body) {
  const { me, mates } = await circleOf(session);
  const rule = await ruleFor(me);
  if (rule.off) throw new APIError("Messages are turned off.", 403, "OFF");
  if (body?.person) {
    const [person] = chosen([body.person], mates);
    const key = pairKey(me, person);
    const chat = await Chat.findOneAndUpdate({ key }, { $setOnInsert: { key, kind: "PAIR", members: [me._id, person], reads: {} }, $set: { school: me.school } }, { upsert: true, new: true }).lean();
    return text(chat);
  }
  if (rule.until) throw new APIError("Your messages are stopped for now.", 403, "PAUSED");
  // In a group, strangers would meet who never followed each other.
  if (me.alone) throw new APIError("Groups are for students of a school.", 403, "FORBIDDEN");
  const people = chosen(body?.people, mates);
  if (people.length < 2) throw new APIError("Choose at least two friends.", 400, "VALIDATION_ERROR");
  const name = wordsOr(body.name, { most: NAME_LETTERS });
  if (await Chat.countDocuments({ kind: "GROUP", owner: me._id }) >= MOST_GROUPS) throw new APIError(`You have ${MOST_GROUPS} groups already. Leave one first.`, 409, "ENOUGH");
  const chat = await Chat.create({ key: `group:${new mongoose.Types.ObjectId()}`, kind: "GROUP", school: me.school, name, owner: me._id, members: [me._id, ...people] });
  await tellScreens(chat, true);
  return text(chat);
}
