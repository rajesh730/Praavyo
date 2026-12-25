/** Public events in the order a visitor needs them. Each is { date, status: { key } }. */
export const isOver = ({ status }) => ["completed", "cancelled"].includes(status.key);
const day = ({ date }) => (date ? new Date(date).getTime() : Infinity);

export const comingEvents = (events) => events.filter((event) => !isOver(event)).sort((a, b) => day(a) - day(b));

/** What is coming, the soonest first; then what is over, the latest first. */
export const inOrder = (events) => [...comingEvents(events), ...events.filter(isOver).sort((a, b) => day(b) - day(a))];
