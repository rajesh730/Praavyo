import connectDB from "@/lib/infrastructure/db";
import { comingEvents } from "@/lib/public/eventOrder";
import { getPublicEventsHubData } from "@/lib/public/publicEventsHub";
import { loadPublicMagazines } from "@/lib/public/publicMagazines";
import { shortPlace } from "@/lib/location/schoolPlace";
import { loadPublicWritings, magazinesFirst, takingTurns } from "@/lib/public/publicWritings";
import { getActiveSchoolPromotions } from "@/lib/schools/schoolPromotions";
import SchoolPromotion from "@/models/SchoolPromotion";

const STORIES = 3;
const FEED = 6;
const MAGAZINES = 2;
const EVENTS = 3;
const SCHOOLS = 5;

// A student who changed school no longer stands among the news of the old one.
const ON_THE_WALL = { showOnSchoolWall: true };

async function writingsOfPromotedSchools() {
  const promotions = await SchoolPromotion.find({ placement: "HOME_SPOTLIGHT", status: "ACTIVE", priority: "PREMIUM" }).select("school").lean();
  const schools = [...new Set(promotions.map(({ school }) => String(school || "")).filter(Boolean))];
  return schools.length ? loadPublicWritings({ ...ON_THE_WALL, school: { $in: schools } }, 40) : [];
}

/** All the home page shows. A piece of writing stands there once: on top, or in the list. */
export async function getPublicHome() {
  await connectDB();
  const [promoted, latest, magazines, { events }, schools] = await Promise.all([
    writingsOfPromotedSchools(),
    loadPublicWritings(ON_THE_WALL),
    loadPublicMagazines(),
    getPublicEventsHubData(),
    getActiveSchoolPromotions("HOME_SPOTLIGHT", SCHOOLS, { randomize: true }),
  ]);
  const stories = takingTurns(promoted, STORIES);
  const onTop = new Set(stories.map(({ id }) => id));
  return {
    stories: stories.map(({ id, title, content, authorStudent, schoolName }) => ({ id, href: `/writings/${id}`, title, content, writer: authorStudent.name, schoolName })),
    feed: magazinesFirst(magazines, latest.filter(({ id }) => !onTop.has(id)), { magazines: MAGAZINES, all: FEED }),
    events: comingEvents(events).slice(0, EVENTS),
    schools: schools.map(({ id, title, href, school, profile }) => ({
      id, href, name: title, place: shortPlace({ schoolLocation: school.location }), logoUrl: profile?.coverImageUrl || "",
    })),
  };
}
