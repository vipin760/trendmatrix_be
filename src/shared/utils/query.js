function parsePagination(query) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

function parseSort(sortQuery, allowedFields, fallback = "-createdAt") {
  if (!sortQuery) {
    return fallback;
  }

  const tokens = String(sortQuery)
    .split(",")
    .map((token) => token.trim())
    .filter(Boolean);

  const validTokens = tokens.filter((token) => {
    const raw = token.startsWith("-") ? token.slice(1) : token;
    return allowedFields.includes(raw);
  });

  return validTokens.length ? validTokens.join(" ") : fallback;
}

module.exports = {
  parsePagination,
  parseSort
};