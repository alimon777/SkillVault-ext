/// <reference types="vitest" />
import { describe, it, expect } from "vitest";
import { parseFrontmatter, extractContent, parseSkillFile } from "../core/parser";

const SAMPLE = `---
name: "React component patterns"
tech: [react, typescript]
ai: [copilot, cursor]
tags: [components, hooks]
version: "1.2"
updated: "2026-03-29"
---

# React Component Patterns
When writing React components:
- Always use functional components with TypeScript`;

describe("parseFrontmatter", () => {
  it("parses name", () => {
    expect(parseFrontmatter(SAMPLE).name).toBe("React component patterns");
  });

  it("parses arrays", () => {
    const fm = parseFrontmatter(SAMPLE);
    expect(fm.tech).toEqual(["react", "typescript"]);
    expect(fm.ai).toEqual(["copilot", "cursor"]);
    expect(fm.tags).toEqual(["components", "hooks"]);
  });

  it("parses version", () => {
    expect(parseFrontmatter(SAMPLE).version).toBe("1.2");
  });

  it("returns defaults for missing frontmatter", () => {
    const fm = parseFrontmatter("# Just a heading");
    expect(fm.name).toBe("");
    expect(fm.tech).toEqual([]);
  });
});

describe("extractContent", () => {
  it("strips frontmatter and returns body", () => {
    const content = extractContent(SAMPLE);
    expect(content).toContain("# React Component Patterns");
    expect(content).not.toContain("---");
  });

  it("returns full text when no frontmatter", () => {
    expect(extractContent("hello world")).toBe("hello world");
  });
});

describe("parseSkillFile", () => {
  it("returns combined skill object", () => {
    const skill = parseSkillFile("by-tech/react/patterns.md", SAMPLE);
    expect(skill.path).toBe("by-tech/react/patterns.md");
    expect(skill.frontmatter.name).toBe("React component patterns");
    expect(skill.content).toContain("functional components");
  });
});
