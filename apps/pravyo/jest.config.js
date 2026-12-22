const nextJest = require("next/jest");

const createJestConfig = nextJest({
  dir: "./",
});

const buildOutput = "<rootDir>/\\.next(?:-isolated)?/";

const customJestConfig = {
  testEnvironment: "node",
  testMatch: ["<rootDir>/tests/**/*.test.js"],
  testPathIgnorePatterns: [buildOutput, "<rootDir>/node_modules/"],
  modulePathIgnorePatterns: [buildOutput],
  watchPathIgnorePatterns: [buildOutput],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/$1",
  },
  clearMocks: true,
};

module.exports = createJestConfig(customJestConfig);
