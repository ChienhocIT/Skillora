import { B, I, L, M, R, W, Y, group, love, oval, path, spark, spiral, star, svg } from "./draw";

type Topic = "backend" | "frontend" | "data" | "design" | "devops" | "business" | "language" | "code";

/** First match wins, so the narrow topics come before the broad ones. */
const topics: [Topic, RegExp][] = [
  ["devops", /\b(docker|kubernetes|k8s|devops|ci\/?cd|cloud|aws|azure|gcp|linux|terraform|github actions)\b|đám mây/i],
  ["data", /\b(sql|data|database|postgres(ql)?|mysql|mongo(db)?|pandas|power bi|excel|machine learning|ai|analytics|statistics)\b|dữ liệu/i],
  ["design", /\b(design|figma|ui|ux|photoshop|illustrator|canva|photography|art|drawing)\b|thiết kế/i],
  ["frontend", /\b(react|next(\.?js)?|vue|angular|css|html|front-?end|web|tailwind|mobile|flutter|swift)\b|giao diện/i],
  ["backend", /\b(spring|java|node(\.?js)?|api|back-?end|go|golang|php|laravel|django|\.net|c#|microservices?)\b/i],
  ["business", /\b(business|marketing|finance|sales|management|leadership|startup|accounting|career|product)\b|kinh doanh/i],
  ["language", /\b(english|ielts|toeic|toefl|japanese|korean|chinese|french|german|language|writing|speaking)\b|tiếng/i],
];

const colors: Record<Topic, string> = {
  backend: Y,
  frontend: L,
  data: M,
  design: "#FF9894",
  devops: "#93cdf8",
  business: "#ffb86b",
  language: "#8cf1c8",
  code: "#ffe789",
};

const code = path("M-25 -10L-39 2L-26 14 M22 -10L36 2L23 14 M4 -18L-6 20", "none", 7);
const hi = (d: string, f: string = W, w = 4) => path(d, f, w);

const art: Record<Topic, string> = {
  backend:
    hi("M-63 -44Q-64 -52 -52 -53L52 -53Q65 -53 65 -43L65 33L-63 33Z") +
    hi("M-55 -42H55V25H-55Z", M, 3) +
    hi("M-78 34H78Q73 52 59 52H-62Q-73 53 -78 34Z", "#e9e8ff") +
    hi("M-15 35H15L10 41H-10Z", I, 2) +
    group(code, "translate(0 -7)") +
    group(hi("M51 11Q92 18 81 -17Q56 -20 51 11Z", Y) + path("M44 17L73 -7", "none", 3), "rotate(16)"),
  frontend:
    hi("M-74 -43Q-74 -54 -62 -54H61Q73 -54 73 -42V40Q74 52 60 52H-62Q-74 52 -74 39Z") +
    hi("M-74 -30H73V-42Q73 -54 61 -54H-62Q-74 -54 -74 -42Z", Y) +
    [-61, -50, -39].map((x) => oval(x, -42, 2.9, 2.9)).join("") +
    path("M-35 31V-8L-1 29V-9 M14 26L45 -7M17 -7H45V19", "none", 7),
  data:
    [8, -25, -58]
      .map((y, j) =>
        group(
          hi("M-56 0Q-3 -28 56 0V31Q53 50 0 50Q-56 48 -56 31Z", [Y, "#bda6f6", W][j]) +
            oval(0, 0, 56, 18, j === 2 ? "#fffffc" : "#f1e9ff", 4) +
            oval(35, 26, 4, 4) +
            path("M-39 28Q-30 32 -18 33", "none", 3),
          `translate(0 ${y + 10})`,
        ),
      )
      .join("") +
    oval(44, 21, 26, 26, "#93cdf8", 4) +
    path("M62 40L83 62", "none", 12) +
    path("M33 19Q37 10 46 10", "none", 4, W),
  design:
    hi("M-54 -57H53V57H-54Z", W) +
    path("M-43 43C-33 4 21 42 40 -30 M-41 -32L40 -30", "none", 4) +
    oval(-40, -32, 7, 7, Y, 3) +
    oval(40, -30, 7, 7, Y, 3) +
    hi("M-13 1L6 -39L27 1L7 24Z", L) +
    path("M7 -31V-4", "none", 3) +
    oval(7, -4, 5, 5, I) +
    hi("M29 11L71 36L50 39L43 57Z", Y),
  devops:
    hi("M-63 33Q-87 28 -82 3Q-79 -20 -56 -18Q-43 -66 -3 -56Q24 -56 36 -22Q73 -32 77 0Q83 36 51 36Z") +
    [-1, 0, 1]
      .map((j) =>
        group(
          hi("M-17 -12L0 -22L17 -12V9L0 19L-17 9Z", j === 1 ? Y : M, 3) + path("M-17 -12L0 -2L17 -12M0 -2V19", "none", 3),
          `translate(${j * 35} ${j === 0 ? -1 : 19})`,
        ),
      )
      .join(""),
  // The two topics below are not in the kit. They follow its line weight and palette.
  business:
    hi("M-68 -50Q-68 -56 -60 -56H60Q68 -56 68 -48V34Q68 42 58 42H-58Q-68 42 -68 34Z") +
    hi("M-48 27V3H-27V27Z", L, 3.5) +
    hi("M-14 27V-13H7V27Z", M, 3.5) +
    hi("M20 27V-32H41V27Z", Y, 3.5) +
    path("M-52 -12L-18 -33L4 -28L38 -47", "none", 5) +
    path("M-32 43L-42 61M32 43L42 61", "none", 6),
  language:
    hi("M-76 -46Q-76 -56 -64 -56H12Q24 -56 24 -44V-8Q24 4 10 4H-34L-56 22L-53 3Q-76 4 -76 -10Z") +
    path("M-49 -9L-28 -45L-7 -9M-41 -22H-15", "none", 6) +
    hi("M-6 14Q-6 -10 12 -10H64Q77 -10 77 4V32Q77 45 64 45H62L66 60L44 45H8Q-6 45 -6 32Z", Y) +
    path("M12 11H58M12 26H42", "none", 5),
  code:
    hi("M-62 -42 Q0 -58 59 -44 V49Q0 39 -62 51Z") + code + path("M-48 -34L-30 -36 M-48 -26L-39 -27", "none", 3),
};

function topicOf(title: string): Topic {
  return topics.find(([, pattern]) => pattern.test(title))?.[0] ?? "code";
}

/** Draws a sticker cover for a course that has no thumbnail. Only the topic picks the drawing, so no title text gets in. */
export function courseCover(title: string) {
  const topic = topicOf(title);
  const tilt = title.length % 2 ? 6 : -6;
  const extras =
    star(59, 56, 0.66, Y, -12) +
    (title.length % 3 ? spark(302, 123, 0.68, W, 10) : love(302, 123, 0.7, topic === "design" ? B : R, 10)) +
    group(spiral, "translate(32 110) scale(.48)") +
    path("M284 37l9 -12M295 46l16 -5M70 107L81 103", "none", 4);
  return {
    color: colors[topic],
    markup: svg(
      extras + group(group(art[topic], "", "character cover-art"), `translate(181 91) rotate(${tilt}) scale(.94)`),
      "0 0 360 180",
    ),
  };
}
