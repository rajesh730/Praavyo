"use client";

import { useState } from "react";
import ListSearch from "@/components/shared/ListSearch";

// Fewer accounts than this are found faster by looking than by searching.
const FEW = 8;
const choices = (accounts, key) => [...new Set(accounts.map((account) => account[key]).filter(Boolean))].sort().map((value) => [value, value]);

/** Finding one account in a long list, by any word of it or by its place: `[found, the search line]`. */
export default function useAccountFilter(accounts, label) {
  const [search, setSearch] = useState("");
  const [province, setProvince] = useState("");
  const [district, setDistrict] = useState("");
  const near = accounts.filter((account) => !province || account.province === province);
  const word = search.trim().toLowerCase();
  const found = near.filter((account) =>
    (!district || account.district === district)
    && [account.name, account.sub, account.person, account.phone, account.email, account.place].join(" ").toLowerCase().includes(word));
  const line = accounts.length > FEW ? (
    <ListSearch
      label={label}
      search={search}
      onSearch={setSearch}
      onClear={() => { setSearch(""); setProvince(""); setDistrict(""); }}
      selects={[
        { name: "All provinces", value: province, onChange: (value) => { setProvince(value); setDistrict(""); }, options: choices(accounts, "province") },
        { name: "All districts", value: district, onChange: setDistrict, options: choices(near, "district") },
      ]}
    />
  ) : null;
  return [found, line];
}
