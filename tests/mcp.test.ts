import { describe, it, expect } from "vitest";
import { ToolRegistry } from "../apps/server/src/tools/registry";
import { registerSystemTools } from "../apps/server/src/tools/system";

describe("MCP tool registry", () => {
  it("registers system tools and lists them", () => {
    const registry = new ToolRegistry();
    registerSystemTools(null as any, registry, {} as any, { auditLogger: null, db: null });
    const names = registry.listNames();
    expect(names).toContain("dex_system_overview");
    expect(names).toContain("dex_system_health");
    expect(names).toContain("dex_computer_info");
  });

  it("rejects duplicate tool registration", () => {
    const registry = new ToolRegistry();
    registerSystemTools(null as any, registry, {} as any, { auditLogger: null, db: null });
    expect(() => registerSystemTools(null as any, registry, {} as any, { auditLogger: null, db: null }))
      .toThrow(/Duplicate tool registration/);
  });

  it("tool definition has required fields", () => {
    const registry = new ToolRegistry();
    registerSystemTools(null as any, registry, {} as any, { auditLogger: null, db: null });
    const tools = registry.listTools();
    const overview = tools.find((t) => t.name === "dex_system_overview");
    expect(overview).toBeDefined();
    expect(typeof overview.description).toBe("string");
    expect(typeof overview.permission).toBe("string");
    expect(typeof overview.timeoutMs).toBe("number");
    expect(typeof overview.category).toBe("string");
    expect(typeof overview.destructive).toBe("boolean");
    expect(typeof overview.requiresApproval).toBe("boolean");
  });
});

describe("dex_system_overview tool", () => {
  it("executes and returns system info", async () => {
    const registry = new ToolRegistry();
    registerSystemTools(null as any, registry, {} as any, { auditLogger: null, db: null });
    const def = registry.get("dex_system_overview")?.toDefinition();
    expect(def).toBeDefined();
    expect(typeof def.execute).toBe("function");
    const result = await def.execute({});
    expect(result.success).toBe(true);
    expect(result.data).toHaveProperty("platform");
    expect(result.data).toHaveProperty("arch");
    expect(result.data).toHaveProperty("hostname");
    expect(result.data).toHaveProperty("uptimeSeconds");
  });
});
