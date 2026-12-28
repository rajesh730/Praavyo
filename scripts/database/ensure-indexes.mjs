import '../shared/load-environment.cjs';
import mongoose from "mongoose";

import Achievement from "../../apps/pravyo/models/Achievement.js";
import ActivityLog from "../../apps/pravyo/models/ActivityLog.js";
import AuditLog from "../../apps/pravyo/models/AuditLog.js";
import Event from "../../apps/pravyo/models/Event.js";
import EventNotice from "../../apps/pravyo/models/EventNotice.js";
import EventRound from "../../apps/pravyo/models/EventRound.js";
import EventSchoolInvitation from "../../apps/pravyo/models/EventSchoolInvitation.js";
import FAQ from "../../apps/pravyo/models/FAQ.js";
import KhojWord from "../../apps/pravyo/models/KhojWord.js";
import MagazineIssue from "../../apps/pravyo/models/MagazineIssue.js";
import Notice from "../../apps/pravyo/models/Notice.js";
import Parent from "../../apps/pravyo/models/Parent.js";
import ParentStudentLink from "../../apps/pravyo/models/ParentStudentLink.js";
import ParticipationRequest from "../../apps/pravyo/models/ParticipationRequest.js";
import RoundParticipant from "../../apps/pravyo/models/RoundParticipant.js";
import RoundSubmission from "../../apps/pravyo/models/RoundSubmission.js";
import SchoolConfig from "../../apps/pravyo/models/SchoolConfig.js";
import SchoolMagazineArticle from "../../apps/pravyo/models/SchoolMagazineArticle.js";
import SchoolPromotion from "../../apps/pravyo/models/SchoolPromotion.js";
import SchoolShowcaseProfile from "../../apps/pravyo/models/SchoolShowcaseProfile.js";
import SchoolInquiry from "../../apps/pravyo/models/SchoolInquiry.js";
import Training from "../../apps/pravyo/models/Training.js";
import TrainingRegistration from "../../apps/pravyo/models/TrainingRegistration.js";
import Student from "../../apps/pravyo/models/Student.js";
import StudentTransfer from "../../apps/pravyo/models/StudentTransfer.js";
import Teacher from "../../apps/pravyo/models/Teacher.js";
import User from "../../apps/pravyo/models/User.js";
import Feedback from "../../apps/pravyo/models/Feedback.js";
import PushSubscription from "../../apps/pravyo/models/PushSubscription.js";
import UserNotification from "../../apps/pravyo/models/UserNotification.js";


const models = [
  Achievement,
  ActivityLog,
  AuditLog,
  Event,
  EventNotice,
  EventRound,
  EventSchoolInvitation,
  FAQ,
  KhojWord,
  MagazineIssue,
  Notice,
  // Parent IDs must be unique across every school: the unique `parentId`
  // index is what makes a duplicate impossible, so it must exist on every
  // database, not only on the one where it was first created by hand.
  Parent,
  ParentStudentLink,
  ParticipationRequest,
  RoundParticipant,
  RoundSubmission,
  SchoolConfig,
  SchoolMagazineArticle,
  SchoolPromotion,
  SchoolShowcaseProfile,
  SchoolInquiry,
  Training,
  TrainingRegistration,
  Student,
  StudentTransfer,
  Teacher,
  User,
  Feedback,
  PushSubscription,
  UserNotification,
];

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is required to ensure database indexes.");
  }

  await mongoose.connect(process.env.MONGODB_URI, {
    bufferCommands: false,
    serverSelectionTimeoutMS: 10000,
  });

  // Migration: the student roll-number index became partial (unique only among
  // ACTIVE students) so graduated/transferred students release their roll. The
  // old non-partial index must be dropped before the new one can be created.
  try {
    const studentIndexes = await Student.collection.indexes();
    const legacyRollIndex = studentIndexes.find(
      (ix) =>
        ix.name === "school_1_grade_1_rollNumber_1" &&
        !ix.partialFilterExpression
    );
    if (legacyRollIndex) {
      await Student.collection.dropIndex("school_1_grade_1_rollNumber_1");
      console.log("Migrated: dropped legacy non-partial student roll index.");
    }
  } catch (error) {
    console.warn("Roll-index migration check skipped:", error.message);
  }

  for (const model of models) {
    await model.createIndexes();
    console.log(`Ensured indexes for ${model.modelName}`);
  }

  await mongoose.disconnect();
  console.log("All declared indexes are ready.");
}

main().catch(async (error) => {
  console.error("Failed to ensure indexes:", error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
