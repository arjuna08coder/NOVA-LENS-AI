/** API route: GET /api/health */
/** Returns the status of the application (no external API keys needed). */
export default function handler(_req: any, res: any) {
  const payload = {
    status: "ok",
    uptime: Math.floor(process.uptime()) + "s",
    environment: process.env.NODE_ENV || "development",
    hostname: process.env.VERCEL_URL || "localhost",
  };
  res.setHeader("Content-Type", "application/json");
  res.status(200).json(payload);
}