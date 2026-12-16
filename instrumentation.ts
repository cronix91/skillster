/** Körs en gång när servern startar: öppnar databasen så att adminkontot skapas direkt. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getDb } = await import("./lib/db");
    getDb();
  }
}
