import { deskToday } from "@/lib/desk/desk";
import connectDB from "@/lib/infrastructure/db";
import { comingEvents } from "@/lib/public/eventOrder";
import { getPublicEventsHubData } from "@/lib/public/publicEventsHub";
import { loadPublicMagazines } from "@/lib/public/publicMagazines";
import { getPublicOrganisations, takeTurns } from "@/lib/public/publicOrganisations";
import { getPublicSchools } from "@/lib/public/publicSchools";
import { publicStars } from "@/lib/public/starStudents";
import { loadPublicWritings, magazinesFirst, takingTurns } from "@/lib/public/publicWritings";

const STORIES = 3;
const FEED = 6;
const MAGAZINES = 2;
const EVENTS = 3;
const TOP_SCHOOLS = 3;
const NEW_DAYS = 30;
const SCHOOLS = 20;

// A student who changed school no longer stands among the news of the old one.
// Writing without a school is on no school wall, and stands here all the same.
const ON_THE_WALL = { $and: [{ $or: [{ showOnSchoolWall: true }, { school: null }] }] };

/** The new writing of the first schools stands on top: the reward for their work. */
function writingsOfTopSchools(schools) {
  const top = schools.slice(0, TOP_SCHOOLS).map(({ id }) => id);
  if (top.length === 0) return [];
  return loadPublicWritings({ ...ON_THE_WALL, school: { $in: top }, publishedAt: { $gte: new Date(Date.now() - NEW_DAYS * 86400000) } }, 40);
}

/** All the home page shows. A piece of writing stands there once: on top, or in the list. */
export async function getPublicHome() {
  await connectDB();
  const schools = (await getPublicSchools()).filter(({ onHome }) => onHome);
  const [topWritings, latest, magazines, { events }, stars, organisations, desk] = await Promise.all([
    writingsOfTopSchools(schools),
    loadPublicWritings(ON_THE_WALL),
    loadPublicMagazines(),
    getPublicEventsHubData(),
    publicStars(),
    getPublicOrganisations(),
    deskToday(),
  ]);
  const stories = takingTurns(topWritings, STORIES);
  const onTop = new Set(stories.map(({ id }) => id));
  return {
    stories: stories.map(({ id, title, content, authorStudent, schoolName }) => ({ id, href: `/writings/${id}`, title, content, writer: authorStudent.name, schoolName })),
    feed: magazinesFirst(magazines, latest.filter(({ id }) => !onTop.has(id)), { magazines: MAGAZINES, all: FEED }),
    events: comingEvents(events).slice(0, EVENTS),
    schools: schools.slice(0, SCHOOLS).map(({ id, href, name, logoUrl }) => ({ id, href, name, logoUrl })),
    stars,
    organisations: takeTurns(organisations),
    desk,
  };
}
