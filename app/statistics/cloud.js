// Only the same three public storefront fields as the checked-in history.
export function mergePublic(
  local,
  remote,
  today = new Date().toISOString().slice(0, 10),
) {
  const history = { ...local };
  for (const [day, row] of Object.entries(remote || {})) {
    if (
      !/^\d{4}-\d\d-\d\d$/.test(day) ||
      day > today ||
      !Number.isFinite(Date.parse(day)) ||
      new Date(day).toISOString().slice(0, 10) !== day ||
      !row
    )
      continue;
    const { ios, minimum, ratings } = row;
    if (
      typeof ios !== "string" ||
      !/^\d+(\.\d+){0,3}$/.test(ios) ||
      !Number.isSafeInteger(minimum) ||
      minimum <= 0 ||
      !Number.isSafeInteger(ratings) ||
      ratings < 0
    )
      continue;
    history[day] = { ios, minimum, ratings };
  }
  return history;
}
