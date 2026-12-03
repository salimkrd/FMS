// Make the standalone Next.js server reachable through the AI Studio / Cloud Run
// container ingress. Next.js reads PORT directly from the environment.
process.env.HOSTNAME = "0.0.0.0";

await import("../.next/standalone/server.js");
