import { describe, expect, it } from "vitest";
import { createTaskSchema, listTasksQuerySchema } from "../src/schemas.js";

describe("request schemas", () => {
  it("accepts a valid task and applies safe defaults", () => {
    const result = createTaskSchema.safeParse({
      taskKey: "DA-001",
      title: "Create a biome asset",
      officeCode: "DA",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.priority).toBe("P2");
      expect(result.data.acceptanceCriteria).toEqual([]);
    }
  });

  it("rejects malformed office codes", () => {
    const result = createTaskSchema.safeParse({
      taskKey: "DA-001",
      title: "Create a biome asset",
      officeCode: "design",
    });
    expect(result.success).toBe(false);
  });

  it("bounds pagination parameters", () => {
    expect(listTasksQuerySchema.safeParse({ limit: "500" }).success).toBe(false);
    expect(listTasksQuerySchema.safeParse({ limit: "25", offset: "0" }).success).toBe(true);
  });
});
