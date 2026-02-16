const ALLOWED_MARKETS = ["crypto", "forex", "stocks", "indices", "commodities"];

const MARKET_ALIASES = {
  nifty: "indices",
  banknifty: "indices",
  finnifty: "indices",
  sensex: "indices"
};

function normalizeMarket(value) {
  if (typeof value !== "string") {
    return value;
  }

  const normalized = value.trim().toLowerCase();
  return MARKET_ALIASES[normalized] || normalized;
}

module.exports = {
  ALLOWED_MARKETS,
  normalizeMarket
};
