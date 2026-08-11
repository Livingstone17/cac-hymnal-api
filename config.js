export const API_BASE = "https://hymnize.com/api";

export const COLLECTIONS = {
  english: {
    regular: `${API_BASE}/collections/cac%2Fenglish%2Fregular`,
    various: `${API_BASE}/collections/cac%2Fenglish%2Fvarious`
  },
  yoruba: {
    regular: `${API_BASE}/collections/cac%2Fyoruba%2Fregular`,
    various: `${API_BASE}/collections/cac%2Fyoruba%2Fvarious`
  }
};

export const LANGUAGES = ["english", "yoruba"];
export const TYPES = ["regular", "various"];

export const PATHS = {
  raw: ".cache/raw",
  normalized: ".cache/normalized",
  data: "data"
};
