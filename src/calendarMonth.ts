// Calendar's pure month helpers (#232), apart from the component so node tests can import them.

/** "YYYY-MM" (month 01-12) → the 1st of that month as a local Date; null when malformed ("2006-13", "2006-1"). */
export const parseMonth = (v?: string | null): Date | null => {
  const m = v ? /^(\d{4})-(0[1-9]|1[0-2])$/.exec(v) : null;
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, 1) : null;
};
