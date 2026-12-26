import { getMapDirectionsUrl, parseGoogleMapEmbed } from "@/lib/location/googleMapEmbed";

/** The Google map of a school or an organisation, and the way there. Nothing without a map. */
export default function PlaceMap({ mapUrl, name, address = "", mapClassName = "mt-3 h-52" }) {
  // Checked again here, so that only a Google map is ever framed.
  const { url: map } = parseGoogleMapEmbed(mapUrl);
  if (!map) return null;
  return (
    <>
      <iframe src={map} title={`Map of ${name}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen className={`block w-full rounded-control border border-line ${mapClassName}`} />
      <a href={getMapDirectionsUrl(map, [name, address].filter(Boolean).join(", "))} target="_blank" rel="noopener noreferrer" className="btn btn-secondary mt-3 w-full">Get directions</a>
    </>
  );
}
