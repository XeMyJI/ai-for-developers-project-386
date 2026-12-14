import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const apiOrigin = process.env.CALENDAR_API_ORIGIN ?? "http://127.0.0.1:3000";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/host": apiOrigin,
      "/schedule": apiOrigin,
      "/meeting-types": apiOrigin,
      "/bookings": apiOrigin,
    },
  },
});
