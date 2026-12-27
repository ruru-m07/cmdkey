import type { Command } from "@cmdkey/react/store";

export interface Emoji {
  readonly id: string;
  readonly glyph: string;
  readonly name: string;
  readonly section: string;
  readonly keywords: readonly string[];
}

type Row = readonly [id: string, glyph: string, name: string, keywords: string];

/** Code points are escaped so the source stays plain ASCII. The name says which emoji it is. */
const CATEGORIES: readonly { readonly section: string; readonly rows: readonly Row[] }[] = [
  {
    section: "Smileys",
    rows: [
      ["grinning", "\u{1F600}", "Grinning face", "smile happy grin joy"],
      ["smiley", "\u{1F603}", "Grinning face with big eyes", "smile happy"],
      ["smile", "\u{1F604}", "Grinning face with smiling eyes", "smile happy"],
      ["grin", "\u{1F601}", "Beaming face with smiling eyes", "smile happy teeth"],
      ["laughing", "\u{1F606}", "Grinning squinting face", "laugh smile lol"],
      ["sweat_smile", "\u{1F605}", "Grinning face with sweat", "smile nervous relief"],
      ["joy", "\u{1F602}", "Face with tears of joy", "laugh lol funny haha"],
      ["wink", "\u{1F609}", "Winking face", "flirt smile playful"],
      ["blush", "\u{1F60A}", "Smiling face with smiling eyes", "smile happy blush"],
      ["yum", "\u{1F60B}", "Yummy face", "delicious tasty tongue"],
      ["heart_eyes", "\u{1F60D}", "Smiling face with heart-eyes", "love smile crush"],
      ["sunglasses", "\u{1F60E}", "Smiling face with sunglasses", "cool smile"],
      ["kissing_heart", "\u{1F618}", "Face blowing a kiss", "love kiss"],
      ["slight_smile", "\u{1F642}", "Slightly smiling face", "smile calm"],
      ["hugging", "\u{1F917}", "Hugging face", "hug smile warm"],
      ["thinking", "\u{1F914}", "Thinking face", "hmm consider wonder"],
      ["neutral", "\u{1F610}", "Neutral face", "meh blank"],
      ["sleeping", "\u{1F634}", "Sleeping face", "sleep tired zzz"],
      ["cry", "\u{1F622}", "Crying face", "sad tear upset"],
      ["angry", "\u{1F620}", "Angry face", "mad rage upset"],
    ],
  },
  {
    section: "Animals & Nature",
    rows: [
      ["dog", "\u{1F436}", "Dog face", "pet puppy animal"],
      ["cat", "\u{1F431}", "Cat face", "pet kitten meow animal"],
      ["rabbit", "\u{1F430}", "Rabbit face", "bunny pet animal"],
      ["fox", "\u{1F98A}", "Fox", "animal clever"],
      ["bear", "\u{1F43B}", "Bear", "animal teddy"],
      ["panda", "\u{1F43C}", "Panda", "animal bamboo"],
      ["koala", "\u{1F428}", "Koala", "animal australia"],
      ["tiger", "\u{1F42F}", "Tiger face", "animal cat stripes"],
      ["lion", "\u{1F981}", "Lion", "animal king mane"],
      ["frog", "\u{1F438}", "Frog", "animal toad green"],
      ["penguin", "\u{1F427}", "Penguin", "animal bird cold"],
      ["owl", "\u{1F989}", "Owl", "animal bird night wise"],
      ["cactus", "\u{1F335}", "Cactus", "plant desert nature"],
      ["sunflower", "\u{1F33B}", "Sunflower", "plant flower nature"],
      ["evergreen", "\u{1F332}", "Evergreen tree", "plant forest nature"],
      ["rainbow", "\u{1F308}", "Rainbow", "weather sky nature"],
    ],
  },
  {
    section: "Food & Drink",
    rows: [
      ["apple", "\u{1F34E}", "Red apple", "food fruit healthy"],
      ["banana", "\u{1F34C}", "Banana", "food fruit yellow"],
      ["grapes", "\u{1F347}", "Grapes", "food fruit wine"],
      ["strawberry", "\u{1F353}", "Strawberry", "food fruit berry"],
      ["pizza", "\u{1F355}", "Pizza", "food slice cheese italian"],
      ["burger", "\u{1F354}", "Hamburger", "food fast lunch"],
      ["fries", "\u{1F35F}", "French fries", "food fast snack"],
      ["taco", "\u{1F32E}", "Taco", "food mexican lunch"],
      ["sushi", "\u{1F363}", "Sushi", "food japanese fish"],
      ["ramen", "\u{1F35C}", "Steaming bowl", "food noodles soup ramen"],
      ["doughnut", "\u{1F369}", "Doughnut", "food dessert sweet"],
      ["cookie", "\u{1F36A}", "Cookie", "food dessert sweet snack"],
      ["cake", "\u{1F382}", "Birthday cake", "food dessert party"],
      ["ice_cream", "\u{1F366}", "Soft ice cream", "food dessert cold sweet"],
      ["coffee", "\u{2615}", "Hot beverage", "drink coffee tea morning"],
      ["beer", "\u{1F37A}", "Beer mug", "drink pub cheers"],
    ],
  },
  {
    section: "Travel & Objects",
    rows: [
      ["car", "\u{1F697}", "Automobile", "travel drive vehicle"],
      ["airplane", "\u{2708}\u{FE0F}", "Airplane", "travel flight plane"],
      ["rocket", "\u{1F680}", "Rocket", "space launch ship"],
      ["bicycle", "\u{1F6B2}", "Bicycle", "travel bike ride"],
      ["soccer", "\u{26BD}", "Soccer ball", "sport football game"],
      ["guitar", "\u{1F3B8}", "Guitar", "music rock band"],
      ["bulb", "\u{1F4A1}", "Light bulb", "idea bright"],
      ["camera", "\u{1F4F7}", "Camera", "photo picture"],
      ["gift", "\u{1F381}", "Wrapped gift", "present party"],
      ["key", "\u{1F511}", "Key", "lock password"],
      ["laptop", "\u{1F4BB}", "Laptop", "computer work"],
      ["watch", "\u{231A}", "Watch", "time clock"],
    ],
  },
];

export const EMOJI: readonly Emoji[] = CATEGORIES.flatMap(({ section, rows }) =>
  rows.map(([id, glyph, name, keywords]) => ({
    id,
    glyph,
    name,
    section,
    keywords: keywords.split(" "),
  })),
);

export const EMOJI_BY_ID: ReadonlyMap<string, Emoji> = new Map(
  EMOJI.map((emoji) => [emoji.id, emoji]),
);

/**
 * One command per emoji. `personalize: false` keeps the grid in a fixed order:
 * learned ranking would otherwise move the cells you pick most.
 */
export function toCommands(onPick: (emoji: Emoji) => void): Command[] {
  return EMOJI.map((emoji) => ({
    id: emoji.id,
    title: emoji.name,
    section: emoji.section,
    keywords: emoji.keywords,
    personalize: false,
    run: () => onPick(emoji),
  }));
}
