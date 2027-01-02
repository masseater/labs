import { vowelRecord } from "#/vowels.ts";
import type { Vowel } from "#/vowels.ts";

/** @hime5 utsushimi.vowel-kana.kana */
const KANA = ["あ", "い", "う", "え", "お"] as const;

/** @hime5 utsushimi.vowel-kana.vowel-kana */
export const VOWEL_KANA: Readonly<Record<Vowel, string>> = vowelRecord(
  (_vowel, index) => KANA[index] ?? "",
);
