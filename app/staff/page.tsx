import type { Metadata } from "next";
import Portal from "./portal";
import "./staff.css";

export const metadata: Metadata = {
  title: "Staff login | Namma Civic Connect",
  robots: { index: false, follow: false },
};
export default function Staff() {
  return <Portal />;
}
