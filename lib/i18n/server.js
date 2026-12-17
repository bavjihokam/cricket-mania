import { cookies } from "next/headers";
import { createTranslator } from "./translations";

export async function getServerLang() {
  let lang = "en";
  try {
    const cookieStore = await cookies();
    const val = cookieStore.get("cm_lang")?.value;
    if (val === "hi" || val === "en") {
      lang = val;
    }
  } catch {
    // Static generation / non-request context safely falls back to English
  }
  return createTranslator(lang);
}
