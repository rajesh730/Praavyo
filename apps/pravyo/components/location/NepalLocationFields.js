"use client";

import { readJson } from "@/lib/client/readJson";
import { useEffect, useId, useMemo, useState } from "react";
import { NEPAL_DISTRICTS, NEPAL_PROVINCES, districtsOf, provinceOfDistrict } from "@/lib/location/nepalLocations";

/** Province <select>: the 7 provinces. `emptyLabel` adds an "any" option. */
export function ProvinceSelect({ value, onChange, emptyLabel = "Choose province", required = false, className = "input w-full", id }) {
  return (
    <select id={id} className={className} value={value || ""} onChange={(event) => onChange(event.target.value)} required={required}>
      <option value="">{emptyLabel}</option>
      {NEPAL_PROVINCES.map((province) => (
        <option key={province.id} value={province.name}>
          {province.name}
        </option>
      ))}
    </select>
  );
}

/**
 * District <select>: the districts of `province`, or all 77 grouped by
 * province when no province is chosen.
 */
export function DistrictSelect({ value, onChange, province = "", emptyLabel = "Choose district", required = false, className = "input w-full", id }) {
  const grouped = useMemo(
    () =>
      NEPAL_PROVINCES.map((row) => ({
        province: row.name,
        districts: NEPAL_DISTRICTS.filter((district) => district.province === row.name),
      })),
    []
  );
  return (
    <select id={id} className={className} value={value || ""} onChange={(event) => onChange(event.target.value)} required={required}>
      <option value="">{emptyLabel}</option>
      {province
        ? districtsOf(province).map((district) => (
            <option key={district.id} value={district.name}>
              {district.name}
            </option>
          ))
        : grouped.map((group) => (
            <optgroup key={group.province} label={group.province}>
              {group.districts.map((district) => (
                <option key={district.id} value={district.name}>
                  {district.name}
                </option>
              ))}
            </optgroup>
          ))}
    </select>
  );
}

/**
 * Municipality name for one district, typed with suggestions: the listed
 * municipalities plus the names schools there registered with (and how many
 * schools each reaches).
 */
export function MunicipalityInput({ district, value, onChange, required = false }) {
  const listId = useId();
  // Suggestions are kept with the district they belong to, so a stale list
  // is ignored rather than cleared inside the effect.
  const [loaded, setLoaded] = useState({ district: "", options: [] });
  const options = loaded.district === district ? loaded.options : [];
  const loading = Boolean(district) && loaded.district !== district;

  useEffect(() => {
    if (!district) return undefined;
    const controller = new AbortController();
    fetch(`/api/locations/municipalities?district=${encodeURIComponent(district)}`, { signal: controller.signal, cache: "no-store" })
      .then((res) => (res.ok ? readJson(res) : null))
      .then((data) => setLoaded({ district, options: data?.data?.municipalities || [] }))
      .catch((error) => {
        if (error.name !== "AbortError") setLoaded({ district, options: [] });
      });
    return () => controller.abort();
  }, [district]);

  const withSchools = options.filter((option) => option.schools > 0);

  return (
    <div>
      <input
        className="input w-full"
        list={listId}
        value={value || ""}
        onChange={(event) => onChange(event.target.value)}
        placeholder={district ? `Municipality in ${district}` : "Choose the district first"}
        disabled={!district}
        required={required}
        autoComplete="off"
      />
      <datalist id={listId}>
        {options.map((option) => (
          <option key={option.name} value={option.name} />
        ))}
      </datalist>
      {district && (
        <p className="mt-1 text-xs text-muted">
          {loading
            ? "Loading municipalities..."
            : withSchools.length > 0
            ? "Schools on Praavyo in this district:"
            : "No school on Praavyo lists a municipality in this district yet. You can still type its name."}
        </p>
      )}
      {withSchools.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {withSchools.map((option) => (
            <button
              key={option.name}
              type="button"
              onClick={() => onChange(option.name)}
              className={`badge ${value === option.name ? "badge-brand" : "badge-neutral"}`}
            >
              {option.name}&nbsp;· {option.schools} school{option.schools === 1 ? "" : "s"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * The location part of "who should receive this?" for PROVINCE, DISTRICT
 * and MUNICIPALITY reach. `value` is { province, district, municipality };
 * `onChange` receives the whole next value.
 */
export function AudienceLocationFields({ reachType, value, onChange }) {
  const set = (patch) => onChange({ ...value, ...patch });
  if (!["PROVINCE", "DISTRICT", "MUNICIPALITY"].includes(reachType)) return null;

  if (reachType === "PROVINCE") {
    return (
      <div className="md:w-1/2">
        <label className="label">Province *</label>
        <ProvinceSelect value={value.province} onChange={(province) => set({ province })} required />
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <div>
        <label className="label">
          Province <span className="font-normal text-muted">(narrows the district list)</span>
        </label>
        <ProvinceSelect
          value={value.province}
          emptyLabel="All provinces"
          onChange={(province) =>
            set({
              province,
              district: province && provinceOfDistrict(value.district) !== province ? "" : value.district,
              municipality: province && provinceOfDistrict(value.district) !== province ? "" : value.municipality,
            })
          }
        />
      </div>
      <div>
        <label className="label">District *</label>
        <DistrictSelect
          value={value.district}
          province={value.province}
          onChange={(district) =>
            set({
              district,
              province: district ? provinceOfDistrict(district) : value.province,
              municipality: district === value.district ? value.municipality : "",
            })
          }
          required
        />
      </div>
      {reachType === "MUNICIPALITY" && (
        <div>
          <label className="label">Municipality *</label>
          <MunicipalityInput
            district={value.district}
            value={value.municipality}
            onChange={(municipality) => set({ municipality })}
            required
          />
        </div>
      )}
    </div>
  );
}
