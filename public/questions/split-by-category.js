/**
 * Split Family Feud questions into category JSON files.
 *
 * Input format (allQuestions.json):
 * {
 *   "Question text": [["Answer A", 77], ["Answer B", 7], ...],
 *   ...
 * }
 *
 * Usage:
 *   node split-by-category.js ./allQuestions.json ./out
 */
const fs = require("fs");
const path = require("path");

const [,, inputPath = "./allQuestions.json", outDir = "./out"] = process.argv;

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

// Category rules: ordered by priority (first match wins)
const RULES = [
  ["Holidays & Life Events", /\b(christmas|easter|birthday|wedding|graduation|prom|new year'?s|secretary'?s day|valentine)\b/i],
  ["Language & Words", /\b(word|phrase|letter|alphabet|sounds like|term)\b/i],
  ["Sports & Games", /\b(sport|nba|nfl|nhl|mlb|baseball|basketball|football|soccer|tennis|golf|hockey|bowling|wrestling|referee|coach|javelin|discus|darts|horseshoe|frisbee|dice|monopoly|hopscotch|tag|hide & seek)\b/i],
  ["Entertainment & Pop Culture", /\b(tv|television|movie|show|music|instrument|celebrity|autograph|comic|cartoon|fictional|superman|hulk|godzilla|popeye|king kong|family guy|modern family)\b/i],
  ["Animals", /\b(animal|dog|cat|bird|fish|horse|cow|pig|bear|lion|tiger|monkey|dolphin|elephant|snake|mouse|rabbit|raccoon|skunk|whale|frog|insect|bug|creature)\b/i],
  ["Food & Drink", /\b(food|eat|eating|drink|beverage|snack|candy|coffee|tea|milk|pizza|hamburger|sandwich|deli|restaurant|cook|boil|bake|fruit|vegetable|soup|cake|bread|cheese|meat|chocolate|potato|pasta|ice cream)\b/i],
  ["Health & Body", /\b(doctor|hospital|dentist|cold|sick|medicine|cpr|pain|body|skin|teeth|eyes|hair|heart|sleep|allergy|infection|shot|weighed|physical|sore throat|runny nose)\b/i],
  ["Transportation & Travel", /\b(car|bus|train|airplane|flight|airport|highway|road|drive|vehicle|truck|motorcycle|boat|subway|taxi|luggage|trip|travel|vacation|camping|hiking)\b/i],
  ["Work & School", /\b(job|work|office|occupation|boss|secretary|tip|clerk|teacher|school|student|class|junior high|college|principal|mailroom)\b/i],
  ["Money & Finance", /\b(money|expense|cost|paid|pay|afford|pawn|tax|bank|salary|income|bill)\b/i],
  ["Clothing & Appearance", /\b(clothes|clothing|dress|shoe|shoes|sock|underwear|bra|tie|jeans|coat|purse|makeup|hairdo|wig|dentures|girdle|glasses|jewelry)\b/i],
  ["Home & Household", /\b(house|home|kitchen|bathroom|bedroom|appliance|furniture|yard|laundry|dishes|dish|refrigerator|microwave|stove|toaster|vacuum|carpet|window|door|sink)\b/i],
  ["Cleaning & Chores", /\b(clean|wash|scrub|sparkling|tidy|laundry|mop|dust)\b/i],
  ["Relationships & Family", /\b(spouse|husband|wife|mother|father|parent|kid|child|children|sister|brother|friend|date|grandma|grandparent)\b/i],
  ["Places & Locations", /\b(egypt|hawaii|canada|scotland|switzerland|england|france|italy|japan|australia|new york|california|place|country|state|city|island|mountain|park|beach|hotel|court|church|prison|zoo|school|store)\b/i],
  ["Habits & Daily Life", /\b(first thing you do|wake up|morning|every day|start the day|routine|nap|go to bed|at night)\b/i],
  ["Feelings & Personality", /\b(afraid|fear|nervous|embarrassed|dread|relaxing|important thing|feel better|dreamed)\b/i],
];

function categorize(question) {
  for (const [cat, rx] of RULES) {
    if (rx.test(question)) return cat;
  }
  return "Everyday Objects & Misc";
}

function slugify(cat) {
  return cat.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") + ".json";
}

ensureDir(outDir);

const raw = fs.readFileSync(inputPath, "utf8");
const all = JSON.parse(raw);

const byCategory = {};
const questionToCategory = {};

for (const [q, answers] of Object.entries(all)) {
  const cat = categorize(q);
  if (!byCategory[cat]) byCategory[cat] = {};
  byCategory[cat][q] = answers;
  questionToCategory[q] = cat;
}

// Write category files
for (const [cat, obj] of Object.entries(byCategory)) {
  const file = path.join(outDir, slugify(cat));
  fs.writeFileSync(file, JSON.stringify(obj, null, 2), "utf8");
}

// Write index + mapping
const counts = Object.fromEntries(
  Object.entries(byCategory).sort((a,b) => Object.keys(b[1]).length - Object.keys(a[1]).length)
    .map(([cat, obj]) => [cat, Object.keys(obj).length])
);

fs.writeFileSync(path.join(outDir, "categories_index.json"), JSON.stringify({
  generatedAt: new Date().toISOString(),
  totalQuestions: Object.keys(all).length,
  categoryCounts: counts,
  categories: Object.keys(byCategory).sort()
}, null, 2), "utf8");

fs.writeFileSync(path.join(outDir, "question_to_category.json"), JSON.stringify(questionToCategory, null, 2), "utf8");

console.log("Done. Wrote", Object.keys(byCategory).length, "category files to", outDir);
