import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "..");

describe("Infrastructure & Security Audit (Docker, Nginx, Hallmark UI, .env)", () => {
  it("docker-compose.yml binds 127.0.0.1:3014:3000 and does NOT expose 5432 or 6379", () => {
    const compose = fs.readFileSync(
      path.join(ROOT, "docker-compose.yml"),
      "utf8"
    );

    expect(compose).toContain('"127.0.0.1:3014:3000"');
    expect(compose).not.toMatch(/["']?0\.0\.0\.0:/);
    expect(compose).not.toMatch(/["']?3000:3000["']?/);
    expect(compose).not.toMatch(/5432:5432/);
    expect(compose).not.toMatch(/6379:6379/);
    expect(compose).toContain("TZ: Asia/Ho_Chi_Minh");
  });

  it("DEPLOY.md Nginx config strictly avoids default_server", () => {
    const deployDoc = fs.readFileSync(path.join(ROOT, "DEPLOY.md"), "utf8");
    expect(deployDoc).toContain("proxy_pass http://127.0.0.1:3014;");
    expect(deployDoc).not.toMatch(/listen\s+\d+[^;]*default_server/);
  });

  it("no .env file with secrets is created in workspace and .gitignore ignores .env", () => {
    expect(fs.existsSync(path.join(ROOT, ".env"))).toBe(false);
    const gitignore = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8");
    expect(gitignore).toMatch(/^\.env$/m);
  });

  it("next.config.ts uses standalone output and Tailwind/CSS uses single #B91C1C accent", () => {
    const nextConfig = fs.readFileSync(
      path.join(ROOT, "next.config.ts"),
      "utf8"
    );
    expect(nextConfig).toContain('output: "standalone"');

    const tailwindConfig = fs.readFileSync(
      path.join(ROOT, "tailwind.config.ts"),
      "utf8"
    );
    expect(tailwindConfig).toContain("#B91C1C");
    expect(tailwindConfig).toContain("#FAF9F6");
  });
});
