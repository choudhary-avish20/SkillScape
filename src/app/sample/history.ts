import type { Entry } from "../../progress/construction.ts";

export const buildings = [
  { id: "python", name: "Python", plot: 0, design: "glass", palette: "mist" },
  { id: "guitar", name: "Guitar", plot: 2, design: "timber", palette: "moss" },
  {
    id: "painting",
    name: "Watercolour",
    plot: 4,
    design: "brick",
    palette: "clay",
  },
  { id: "hindi", name: "Hindi", plot: 6, design: "timber", palette: "clay" },
];
const stories = [
  [
    "I ran my first Python script.",
    "Printed the price of a notebook using a variable.",
    "Converted a string to a number for my bill calculator.",
    "Used an if statement to check a discount.",
    "Made a list of groceries.",
    "Added a new item using append.",
    "Looped through the shopping list.",
    "Summed the prices without a calculator.",
    "I wrote a function to total one basket.",
    "Nested loops abhi bhi confusing hain. I keep counting the first basket twice.",
    "I drew two baskets on paper. One loop picks a basket and the other adds its prices. My totals finally match!",
  ],
  [
    "Tuned all six strings with a tuner.",
    "Found a comfortable grip for the pick.",
    "Played an E minor chord.",
    "Practised downstrokes with a metronome.",
    "My C chord buzzes on the second string.",
    "Moving my thumb lower helped the C chord ring out.",
    "Aaj G se C change kiya, but I still lose the beat.",
    "Slowed down to 60 bpm and switched from G to C four times without stopping.",
  ],
  [
    "Mixed a warm and a cool green.",
    "Tested how much water the brush holds.",
    "Painted a wet-on-wet sky.",
    "Tried lifting colour with a dry brush.",
    "My hills bled into the sky while the paper was damp.",
    "Waited for the sky to dry before adding the hills. The edges finally stayed sharp.",
  ],
  [
    "Learned how to introduce myself in Hindi.",
    "Practised numbers from one to ten.",
    "Read the names of vegetables at the market.",
    "आज मैंने हिंदी में टमाटर का दाम पूछा।",
  ],
];
export function sampleHistory(now: number): Entry[] {
  return buildings
    .flatMap((skill, i) =>
      stories[i].map((body, j) => {
        const offset = stories[i].length - 1 - j;
        const hours = [12, 32, 56, 83][i] + offset * 96;
        return {
          id: skill.id + "-" + j,
          skill_id: skill.id,
          created_at: new Date(now - hours * 3600000).toISOString(),
          deleted_at: null,
          room: null,
          milestone: false,
          body,
        };
      }),
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}
