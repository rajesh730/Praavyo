import { APIError } from "@/lib/infrastructure/apiResponse";
import { publishRealtimeEvent } from "@/lib/infrastructure/realtimeBus";
import Chat from "@/models/Chat";
import ChatMessage from "@/models/ChatMessage";
import ChatRule from "@/models/ChatRule";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import Student from "@/models/Student";
import { PAUSE_DAYS, chatChannel } from "./chatRules";
import { PRAAVYO_HOUSE } from "./followRules";

const WHERE = { CLASS: "In the class chat", GROUP: "In a group", PAIR: "Between two students" };
const PERSON = { path: "sender", select: "name grade" };
const BEFORE = 3;

export const reportedMessages = (school) => ChatMessage.countDocuments({ school: { $in: [].concat(school) }, status: "REPORTED" });

/** Reported messages with the few just before each, and nothing else: a school does not read its students' chats. */
export async function schoolChats(school) {
  const [rule, rows] = await Promise.all([
    ChatRule.findById(school).populate("paused.student", "name grade").lean(),
    ChatMessage.find({ school, status: "REPORTED" }).select("+report").sort({ updatedAt: -1 }).limit(50).populate(PERSON).populate("chat", "kind name").lean(),
  ]);
  const titles = new Map((await SchoolMagazineArticle.find({ _id: { $in: rows.map(({ writing }) => writing).filter(Boolean) } }).select("title").lean()).map((one) => [String(one._id), one.title]));
  const messages = await Promise.all(rows.map(async (row) => {
    const before = await ChatMessage.find({ chat: row.chat?._id, createdAt: { $lt: row.createdAt }, status: { $ne: "TAKEN_BACK" } }).sort({ createdAt: -1 }).limit(BEFORE).populate(PERSON).lean();
    return {
      id: String(row._id),
      name: row.sender?.name || "Someone who left",
      grade: row.sender?.grade || "",
      text: row.writing ? `${row.text}: “${titles.get(String(row.writing)) || "deleted"}”` : row.text,
      at: row.createdAt,
      where: row.chat?.kind === "GROUP" ? `In the group “${row.chat.name}”` : WHERE[row.chat?.kind] || "",
      reason: row.report?.reason || "",
      before: before.reverse().map((one) => ({ id: String(one._id), name: one.sender?.name || "Someone who left", text: one.text })),
    };
  }));
  return {
    off: Boolean(rule?.off),
    messages,
    paused: (rule?.paused || []).filter(({ student, until }) => student && until > new Date()).map(({ student, until }) => ({ id: String(student._id), name: student.name, grade: student.grade, until })),
  };
}

const pause = async (school, student) => {
  await ChatRule.updateOne({ _id: school }, { $pull: { paused: { student } } }, { upsert: true });
  await ChatRule.updateOne({ _id: school }, { $push: { paused: { student, until: new Date(Date.now() + PAUSE_DAYS * 86400000) } } });
};

/** KEEP, REMOVE or STOP (remove, and no messages for a week) a message; ALLOW a student again; ON and OFF for the school. */
export async function decideChat(school, { action, id } = {}) {
  if (action === "ON" || action === "OFF") {
    await ChatRule.updateOne({ _id: school }, { $set: { off: action === "OFF" } }, { upsert: true });
  } else if (!/^[a-f0-9]{24}$/i.test(String(id || ""))) {
    throw new APIError("Choose what to do.", 400, "VALIDATION_ERROR");
  } else if (action === "ALLOW") {
    await ChatRule.updateOne({ _id: school }, { $pull: { paused: { student: id } } });
  } else if (["KEEP", "REMOVE", "STOP"].includes(action)) {
    const kept = action === "KEEP";
    const row = await ChatMessage.findOneAndUpdate({ _id: id, school, status: "REPORTED" }, { $set: kept ? { status: "SHOWN", keptAt: new Date() } : { status: "REMOVED" } }, { new: true }).lean();
    if (!row) throw new APIError("Someone has already looked at this.", 409, "ALREADY_DONE");
    if (kept) {
      // Back under the name in the list, if nothing newer stands there.
      await Chat.updateOne({ _id: row.chat, $or: [{ last: null }, { "last.at": { $lt: row.createdAt } }] }, { $set: { last: { message: row._id, sender: row.sender, text: row.text, at: row.createdAt } } });
    }
    if (action === "STOP" && await Student.exists({ _id: row.sender, ...(school === PRAAVYO_HOUSE ? { status: "INDEPENDENT" } : { school }) })) await pause(school, row.sender);
    await publishRealtimeEvent(chatChannel(school), { chat: String(row.chat), started: false });
    return;
  } else {
    throw new APIError("Choose what to do.", 400, "VALIDATION_ERROR");
  }
  await publishRealtimeEvent(chatChannel(school), { chat: "", started: school !== PRAAVYO_HOUSE });
}
