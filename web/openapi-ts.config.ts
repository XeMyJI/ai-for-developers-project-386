import { defineConfig } from "@hey-api/openapi-ts";

export default defineConfig({
  input: "../openapi/openapi.yaml",
  output: "src/client",
  plugins: [
    {
      name: "@hey-api/client-fetch",
      baseUrl: false,
    },
    "@hey-api/sdk",
  ],
});
