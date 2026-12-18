import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
    ...nextVitals,
    ...nextTs,
    globalIgnores([
        ".next/**",
        ".test-dist/**",
        "brag-output*/**",
        "design/**",
        "node_modules/**",
        "out/**",
        "build/**",
        "next-env.d.ts",
    ]),
    {
        files: ["**/*.cjs"],
        rules: { "@typescript-eslint/no-require-imports": "off" },
    },
    {
        files: [
            "components/savings/goal-cover.tsx",
            "components/savings/link-preview.tsx",
            "components/savings/goal-photo-field.tsx",
            "components/dialogs/screenshot-import.tsx",
        ],
        rules: { "@next/next/no-img-element": "off" },
    },
]);
