"use client";

import React from "react";
import {
  JABAR_REGIONS,
  findDistrictCoords,
  getDistrictsForRegency,
  normalizeRegency,
} from "@/lib/regions";

export interface RegionValue {
  regency: string;
  district: string;
  lat: number;
  lng: number;
}

interface RegionSelectorProps {
  idPrefix: string;
  regency: string;
  district: string;
  onChange: (next: RegionValue) => void;
  disabled?: boolean;
}

export function RegionSelector({
  idPrefix,
  regency,
  district,
  onChange,
  disabled = false,
}: RegionSelectorProps) {
  const normRegency = normalizeRegency(regency);
  const regencyKnown = JABAR_REGIONS.some((r) => r.regency === normRegency);
  const regencyOptions = regencyKnown
    ? JABAR_REGIONS.map((r) => r.regency)
    : [normRegency, ...JABAR_REGIONS.map((r) => r.regency)].sort((a, b) =>
        a.localeCompare(b, "id")
      );

  const baseDistricts = getDistrictsForRegency(normRegency);
  const districtKnown = baseDistricts.some(
    (d) => d.name.toLowerCase() === district.trim().toLowerCase()
  );
  const districtOptions =
    districtKnown || !district.trim()
      ? baseDistricts.map((d) => d.name)
      : [district.trim(), ...baseDistricts.map((d) => d.name)].sort((a, b) =>
          a.localeCompare(b, "id")
        );

  const handleRegencyChange = (nextReg: string) => {
    const firstDist = getDistrictsForRegency(nextReg)[0];
    onChange({
      regency: nextReg,
      district: firstDist.name,
      lat: firstDist.lat,
      lng: firstDist.lng,
    });
  };

  const handleDistrictChange = (nextDist: string) => {
    const coords = findDistrictCoords(normRegency, nextDist);
    onChange({
      regency: normRegency,
      district: nextDist,
      lat: coords.lat,
      lng: coords.lng,
    });
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      <div className="space-y-1.5">
        <label
          htmlFor={`${idPrefix}-regency`}
          className="text-sm font-medium block"
          style={{ color: "var(--m3-ink-sub)" }}
        >
          Kabupaten / Kota
        </label>
        <select
          id={`${idPrefix}-regency`}
          value={normRegency}
          disabled={disabled}
          onChange={(e) => handleRegencyChange(e.target.value)}
          className="m3-input w-full"
        >
          {regencyOptions.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor={`${idPrefix}-district`}
          className="text-sm font-medium block"
          style={{ color: "var(--m3-ink-sub)" }}
        >
          Kecamatan
        </label>
        <select
          id={`${idPrefix}-district`}
          value={district.trim() || districtOptions[0]}
          disabled={disabled}
          onChange={(e) => handleDistrictChange(e.target.value)}
          className="m3-input w-full"
        >
          {districtOptions.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
