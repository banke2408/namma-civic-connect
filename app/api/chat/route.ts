import { NextRequest } from "next/server";
import { cityFrom, cities } from "@/lib/types";
import { z } from "zod";
import { fail, guard } from "@/lib/http";
const messages = z
  .array(
    z.object({
      role: z.enum(["user", "model"]),
      text: z.string().trim().min(1).max(1800),
    }),
  )
  .min(1)
  .max(9);
const guide = `You are Namma AI for the independent Namma Civic Connect community portal. Help residents describe or categorize local civic problems, prioritize safely, or use this website. Answer in the user's language including Kannada. Stay on civic topics. Use plain text and a concise friendly response under 90 words, no markdown. Do not invent addresses, contacts, policies, deadlines or status updates. Direct urgent dangers to local emergency services. Never request personal or private information. You cannot file reports, see live records, or notify officials.
Website instructions: Search Community Feed by keyword, area or ID, or use Map. Upvote or bookmark a duplicate. Report an Issue needs a title, category, description, area or ward, landmark and severity. Photo and map pin are optional. For precise location choose Find on map or Add a map pin. Search a landmark or paste coordinates or use GPS, drag the pin, and confirm Use this pin. Google Maps lets you attach a named place. Anonymous reporting is the default. Categories are Roads & Potholes, Streetlights, Water Supply, Drainage, Garbage, Trees & Parks and Other. Track Issue accepts a CIV-year-number ID. My Reports shows submissions and saved items for this browser. Staff login is at /staff. City admins assign issues to officers. Only an assigned officer or a super admin can post progress and resolve an issue with photo proof. The reporter can verify or reopen a resolution on the original browser. This community site is not a government service.`;
export async function POST(req: NextRequest) {
  const city =
    cities[cityFrom(req.nextUrl.searchParams.get("city")) || "bengaluru"];
  const denied = guard(req, "chat", 10, 24000);
  if (denied) return denied;
  const data = messages.safeParse(await req.json().catch(() => null));
  if (!data.success) return fail("Please send a shorter question.");
  const key = process.env.GEMINI_API_KEY;
  if (key)
    try {
      const r = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent",
        {
          method: "POST",
          headers: {
            "x-goog-api-key": key,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [
                {
                  text:
                    guide +
                    " This portal supports Bengaluru (Bangalore) and Kalaburagi (Gulbarga), Karnataka. The current city is " +
                    city.name +
                    ". Change city with the header location selector. Type a place to see map suggestions.",
                },
              ],
            },
            contents: data.data.map((m) => ({
              role: m.role,
              parts: [{ text: m.text }],
            })),
            generationConfig: { maxOutputTokens: 550, temperature: 0.35 },
          }),
          signal: AbortSignal.timeout(18000),
        },
      );
      if (r.ok) {
        const json = await r.json();
        const text = json.candidates?.[0]?.content?.parts?.find(
          (p: { text?: string; thought?: boolean }) => p.text && !p.thought,
        )?.text;
        if (text) return Response.json({ text: text.slice(0, 1750) });
      }
    } catch {}
  return fail(
    "Namma AI is unavailable right now. You can still report or track an issue below.",
    503,
  );
}
