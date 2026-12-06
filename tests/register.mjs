import { register } from "node:module";
register("./loader.mjs", import.meta.url);

// Legacy operator workflow tests intentionally exercise private write permissions.
process.env.DASHBOARD_MODE = "operator";
