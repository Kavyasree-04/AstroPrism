export function getHealthStatus() {
  return {
    status: "ok",
    message: "AstroPrism API is running",
    timestamp: new Date().toISOString(),
  };
}

export function createDatabaseHealthCheck(query: () => Promise<unknown>): () => Promise<boolean> {
  return async () => {
    try {
      await query();
      return true;
    } catch {
      return false;
    }
  };
}
