import { afterEach, describe, expect, it, vi } from "vitest";
import { copyText } from "../clipboard";

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubBrowser({
  writeText,
  execCommand,
}: {
  writeText: () => Promise<void>;
  execCommand: () => boolean;
}) {
  const textarea = { value: "", select: vi.fn() };
  const body = { appendChild: vi.fn(), removeChild: vi.fn() };
  const exec = vi.fn(execCommand);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  vi.stubGlobal("document", { createElement: () => textarea, body, execCommand: exec });
  return { textarea, body, exec };
}

const refused = () => Promise.reject(new Error("denied"));

describe("copyText", () => {
  it("succeeds through the Clipboard API without the fallback", async () => {
    const { exec } = stubBrowser({ writeText: async () => {}, execCommand: () => false });
    expect(await copyText("link")).toBe(true);
    expect(exec).not.toHaveBeenCalled();
  });

  it("succeeds when the fallback copies", async () => {
    const { textarea, body } = stubBrowser({ writeText: refused, execCommand: () => true });
    expect(await copyText("link")).toBe(true);
    expect(textarea.value).toBe("link");
    expect(body.removeChild).toHaveBeenCalledWith(textarea);
  });

  it("fails when the fallback reports it copied nothing", async () => {
    stubBrowser({ writeText: refused, execCommand: () => false });
    expect(await copyText("link")).toBe(false);
  });

  it("fails, and still removes the textarea, when the fallback throws", async () => {
    const { textarea, body } = stubBrowser({
      writeText: refused,
      execCommand: () => {
        throw new Error("unsupported");
      },
    });
    expect(await copyText("link")).toBe(false);
    expect(body.removeChild).toHaveBeenCalledWith(textarea);
  });
});
