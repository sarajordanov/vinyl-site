// The columns that are safe to send to the browser (never the password hash)
export const USER_FIELDS = "id, email, name, role, phone, address_line, city, postal_code, country, email_verified_at";

// What a password is missing, as short phrases
export function passwordProblems(password) {
  const problems = [];
  if (password.length < 8) problems.push("8 or more characters");
  if (!/\p{Ll}/u.test(password)) problems.push("a lowercase letter");
  if (!/\p{Lu}/u.test(password)) problems.push("an uppercase letter");
  if (!/\p{Nd}/u.test(password)) problems.push("a number");
  if (!/[^\p{L}\p{N}]/u.test(password)) problems.push("a special character");
  return problems;
}