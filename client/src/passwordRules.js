export const passwordRules = [
  { label: "8 or more characters", test: (p) => p.length >= 8 },
  { label: "A lowercase letter", test: (p) => /\p{Ll}/u.test(p) },
  { label: "An uppercase letter", test: (p) => /\p{Lu}/u.test(p) },
  { label: "A number", test: (p) => /\p{Nd}/u.test(p) },
  { label: "A special character", test: (p) => /[^\p{L}\p{N}]/u.test(p) },
];