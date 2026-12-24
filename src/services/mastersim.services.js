import axios from "axios";

// Relative URL on purpose: the API sends no CORS headers, so requests go through
// this site (the /api/mastersim proxy in vite.config.js, which `vite preview` uses too).
const mastersim = axios.create({ baseURL: "/api/mastersim" });

const text = (value) => (value === null || value === undefined ? "" : String(value).trim());

// The API mixes strings and numbers ("46465000" and 4744959880), and MEMBER_ID is
// empty for some accounts, so every row is turned into the same shape here.
// [{ memberId, name, phone, credit }]
export const getMastersimCredit = async () => {
  const res = await mastersim.get("/checkmaster_credit.php");
  const rows = Array.isArray(res.data) ? res.data : [];
  return rows.map((row) => ({
    memberId: text(row.MEMBER_ID),
    name: text(row.MEMBER_NAME),
    phone: text(row.TELEPHONE),
    credit: Number(row.CREDIT_AMT) || 0,
  }));
};
