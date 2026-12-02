import pg from "pg";

// Return DATE columns as plain "YYYY-MM-DD" strings. By default, pg turns them
// into JS Date objects at local midnight, which shifts the value once converted
// to UTC for JSON (e.g. 2027-01-15 -> "2027-01-15T07:00:00.000Z").
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);

// One connection pool per process. Opening a new connection per request is
// slow and quickly exhausts the connection limit on small hosted databases.
export function createPool(connectionString: string, ssl: boolean) {
  return new pg.Pool({
    connectionString,
    ssl: ssl ? { rejectUnauthorized: false } : undefined,
    max: 10,
  });
}
