// Exercise library used by the plan builder. Muscle slugs match the body map
// (react-muscle-highlighter): abs, adductors, biceps, calves, chest, deltoids,
// forearm, gluteal, hamstring, lower-back, obliques, quadriceps, tibialis,
// trapezius, triceps, upper-back.

export const MUSCLES = [
  "abs", "adductors", "biceps", "calves", "chest", "deltoids", "forearm", "gluteal",
  "hamstring", "lower-back", "obliques", "quadriceps", "tibialis", "trapezius", "triceps", "upper-back",
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const MUSCLE_LABELS: Record<Muscle, string> = {
  abs: "Brzuch",
  adductors: "Przywodziciele",
  biceps: "Biceps",
  calves: "Łydki",
  chest: "Klatka piersiowa",
  deltoids: "Barki",
  forearm: "Przedramiona",
  gluteal: "Pośladki",
  hamstring: "Dwugłowe uda",
  "lower-back": "Dolny grzbiet",
  obliques: "Skośne brzucha",
  quadriceps: "Czworogłowe uda",
  tibialis: "Piszczelowe",
  trapezius: "Czworoboczny",
  triceps: "Triceps",
  "upper-back": "Górny grzbiet",
};

export interface Exercise {
  name: string;
  category: "Nogi i pośladki" | "Plecy" | "Klatka i barki" | "Ramiona" | "Brzuch i core" | "Cardio i całe ciało";
  primary: Muscle[];
  secondary: Muscle[];
}

const ex = (
  name: string,
  category: Exercise["category"],
  primary: Muscle[],
  secondary: Muscle[] = []
): Exercise => ({ name, category, primary, secondary });

export const EXERCISES: Exercise[] = [
  // Nogi i pośladki
  ex("Przysiad ze sztangą", "Nogi i pośladki", ["quadriceps", "gluteal"], ["adductors", "lower-back", "abs"]),
  ex("Przysiad goblet", "Nogi i pośladki", ["quadriceps", "gluteal"], ["adductors", "abs"]),
  ex("Przysiad bułgarski", "Nogi i pośladki", ["quadriceps", "gluteal"], ["adductors", "hamstring"]),
  ex("Przysiad sumo", "Nogi i pośladki", ["gluteal", "adductors"], ["quadriceps"]),
  ex("Wykroki chodzone", "Nogi i pośladki", ["quadriceps", "gluteal"], ["hamstring", "adductors"]),
  ex("Wykroki w tył", "Nogi i pośladki", ["gluteal", "quadriceps"], ["hamstring"]),
  ex("Hip thrust", "Nogi i pośladki", ["gluteal"], ["hamstring", "quadriceps"]),
  ex("Glute bridge", "Nogi i pośladki", ["gluteal"], ["hamstring", "abs"]),
  ex("Martwy ciąg rumuński", "Nogi i pośladki", ["hamstring", "gluteal"], ["lower-back", "forearm"]),
  ex("Martwy ciąg klasyczny", "Nogi i pośladki", ["gluteal", "hamstring", "lower-back"], ["quadriceps", "trapezius", "forearm"]),
  ex("Wejścia na skrzynię", "Nogi i pośladki", ["quadriceps", "gluteal"], ["calves"]),
  ex("Wypychanie na suwnicy", "Nogi i pośladki", ["quadriceps", "gluteal"], ["adductors"]),
  ex("Prostowanie nóg na maszynie", "Nogi i pośladki", ["quadriceps"]),
  ex("Uginanie nóg na maszynie", "Nogi i pośladki", ["hamstring"], ["calves"]),
  ex("Odwodzenie nóg (maszyna/guma)", "Nogi i pośladki", ["gluteal"]),
  ex("Przywodzenie nóg na maszynie", "Nogi i pośladki", ["adductors"]),
  ex("Odwodzenie nogi w tył (kickback)", "Nogi i pośladki", ["gluteal"], ["hamstring"]),
  ex("Wspięcia na palce", "Nogi i pośladki", ["calves"]),
  ex("Good morning", "Nogi i pośladki", ["hamstring", "lower-back"], ["gluteal"]),

  // Plecy
  ex("Podciąganie na drążku", "Plecy", ["upper-back"], ["biceps", "forearm", "deltoids"]),
  ex("Ściąganie drążka wyciągu górnego", "Plecy", ["upper-back"], ["biceps", "deltoids"]),
  ex("Wiosłowanie sztangą", "Plecy", ["upper-back"], ["biceps", "lower-back", "deltoids", "trapezius"]),
  ex("Wiosłowanie hantlem", "Plecy", ["upper-back"], ["biceps", "deltoids"]),
  ex("Przyciąganie linki wyciągu dolnego", "Plecy", ["upper-back"], ["biceps", "trapezius"]),
  ex("Face pull", "Plecy", ["deltoids", "trapezius"], ["upper-back"]),
  ex("Szrugsy", "Plecy", ["trapezius"], ["forearm"]),
  ex("Hiperekstensje", "Plecy", ["lower-back"], ["gluteal", "hamstring"]),

  // Klatka i barki
  ex("Pompki", "Klatka i barki", ["chest"], ["triceps", "deltoids", "abs"]),
  ex("Pompki na kolanach", "Klatka i barki", ["chest"], ["triceps", "deltoids"]),
  ex("Wyciskanie sztangi na ławce", "Klatka i barki", ["chest"], ["triceps", "deltoids"]),
  ex("Wyciskanie hantli na ławce skośnej", "Klatka i barki", ["chest", "deltoids"], ["triceps"]),
  ex("Rozpiętki", "Klatka i barki", ["chest"], ["deltoids"]),
  ex("Wyciskanie hantli nad głowę", "Klatka i barki", ["deltoids"], ["triceps", "trapezius"]),
  ex("Unoszenie hantli bokiem", "Klatka i barki", ["deltoids"], ["trapezius"]),
  ex("Unoszenie hantli w przód", "Klatka i barki", ["deltoids"], ["chest"]),
  ex("Odwrotne rozpiętki", "Klatka i barki", ["deltoids", "upper-back"], ["trapezius"]),

  // Ramiona
  ex("Uginanie ramion z hantlami", "Ramiona", ["biceps"], ["forearm"]),
  ex("Uginanie młotkowe", "Ramiona", ["biceps", "forearm"]),
  ex("Prostowanie ramion na wyciągu", "Ramiona", ["triceps"]),
  ex("Francuskie wyciskanie", "Ramiona", ["triceps"]),
  ex("Dipy na ławce", "Ramiona", ["triceps"], ["chest", "deltoids"]),

  // Brzuch i core
  ex("Plank", "Brzuch i core", ["abs"], ["obliques", "deltoids"]),
  ex("Plank bokiem", "Brzuch i core", ["obliques"], ["abs", "gluteal"]),
  ex("Dead bug", "Brzuch i core", ["abs"], ["obliques"]),
  ex("Bird dog", "Brzuch i core", ["lower-back", "abs"], ["gluteal"]),
  ex("Brzuszki", "Brzuch i core", ["abs"]),
  ex("Unoszenie nóg w zwisie", "Brzuch i core", ["abs"], ["obliques", "forearm"]),
  ex("Russian twist", "Brzuch i core", ["obliques"], ["abs"]),
  ex("Pallof press", "Brzuch i core", ["obliques", "abs"]),
  ex("Hollow hold", "Brzuch i core", ["abs"]),

  // Cardio i całe ciało
  ex("Kettlebell swing", "Cardio i całe ciało", ["gluteal", "hamstring"], ["lower-back", "deltoids", "abs"]),
  ex("Burpees", "Cardio i całe ciało", ["quadriceps", "chest"], ["abs", "deltoids", "triceps", "gluteal"]),
  ex("Mountain climbers", "Cardio i całe ciało", ["abs"], ["quadriceps", "deltoids"]),
  ex("Thruster", "Cardio i całe ciało", ["quadriceps", "deltoids"], ["gluteal", "triceps", "abs"]),
  ex("Skakanka", "Cardio i całe ciało", ["calves"], ["quadriceps", "deltoids"]),
  ex("Wioślarz (ergometr)", "Cardio i całe ciało", ["upper-back", "quadriceps"], ["biceps", "hamstring", "gluteal"]),
  ex("Rower stacjonarny", "Cardio i całe ciało", ["quadriceps"], ["calves", "gluteal"]),
  ex("Marsz na bieżni pod górę", "Cardio i całe ciało", ["gluteal", "calves"], ["hamstring", "quadriceps"]),
];

export function isMuscle(v: unknown): v is Muscle {
  return typeof v === "string" && (MUSCLES as readonly string[]).includes(v);
}
