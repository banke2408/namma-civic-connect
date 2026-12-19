"use client";
import { createContext, useContext } from "react";
import { cities, type City } from "@/lib/types";
export const CityContext = createContext<City>("bengaluru");
export function useCity() {
  const city = useContext(CityContext);
  return { city, ...cities[city] };
}
