import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { FoundPanel } from "../FoundPanel";

// Stand-in for Cloudflare's widget: two buttons that fire the callbacks the
// real widget fires, so each test decides how verification ends.
vi.mock("@marsidev/react-turnstile", () => ({
  Turnstile: ({ onSuccess, onError }: { onSuccess: (t: string) => void; onError: () => void }) => (
    <div data-testid="turnstile-widget">
      <button onClick={() => onSuccess("turnstile-token")}>simulate pass</button>
      <button onClick={() => onError()}>simulate fail</button>
    </div>
  ),
}));

vi.mock("@/contexts/ThemeContext", () => ({
  useTheme: () => ({ theme: "light" }),
}));

const LINKS = {
  whatsapp: "https://wa.me/1234567890?text=Hey",
  sms: "sms:+1234567890?&body=Hey",
  email: "mailto:found@example.com?subject=Found&body=Hey",
};

const originalFetch = global.fetch;

function mockApi(response: { ok: boolean; body?: unknown }) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: response.ok,
    json: async () => response.body ?? {},
  });
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

function renderPanel(item: string | null = null) {
  return render(<FoundPanel item={item} siteKey="test-site-key" emailDomain="example.com" />);
}

describe("FoundPanel", () => {
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("shows no contact links before the visitor is verified", () => {
    mockApi({ ok: true, body: LINKS });
    renderPanel();

    expect(screen.getByRole("status")).toHaveTextContent(/checking/i);
    expect(screen.queryByRole("link", { name: /whatsapp/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /email/i })).not.toBeInTheDocument();
  });

  it("labels the buttons and spins while verification runs, so they do not look broken", () => {
    mockApi({ ok: true, body: LINKS });
    renderPanel();

    const whatsapp = screen.getByRole("button", { name: /message me on whatsapp/i });
    const email = screen.getByRole("button", { name: /email me/i });
    expect(whatsapp).toBeDisabled();
    expect(email).toBeDisabled();
    expect(screen.getAllByTestId("found-spinner")).toHaveLength(2);
  });

  it("trades the Turnstile token and item for links, then shows them", async () => {
    const fetchMock = mockApi({ ok: true, body: LINKS });
    renderPanel("jacket");

    fireEvent.click(screen.getByText("simulate pass"));

    const whatsapp = await screen.findByRole("link", { name: /whatsapp/i });
    expect(whatsapp).toHaveAttribute("href", LINKS.whatsapp);
    expect(screen.getByRole("link", { name: /email me/i })).toHaveAttribute("href", LINKS.email);
    expect(screen.getByRole("link", { name: /text/i })).toHaveAttribute("href", LINKS.sms);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/found",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ token: "turnstile-token", item: "jacket" }),
      }),
    );
  });

  it("removes the Turnstile widget once the links are in hand", async () => {
    mockApi({ ok: true, body: LINKS });
    renderPanel();

    fireEvent.click(screen.getByText("simulate pass"));

    await screen.findByRole("link", { name: /whatsapp/i });
    expect(screen.queryByTestId("turnstile-widget")).not.toBeInTheDocument();
  });

  it("falls back to the found@ address when the API refuses", async () => {
    mockApi({ ok: false });
    renderPanel();

    fireEvent.click(screen.getByText("simulate pass"));

    expect(await screen.findByText("found@example.com")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /whatsapp/i })).not.toBeInTheDocument();
  });

  it("falls back to the found@ address when Turnstile fails", async () => {
    mockApi({ ok: true, body: LINKS });
    renderPanel();

    fireEvent.click(screen.getByText("simulate fail"));

    expect(await screen.findByText("found@example.com")).toBeInTheDocument();
  });

  it("lets the visitor try verification again after a failure", async () => {
    mockApi({ ok: true, body: LINKS });
    renderPanel();

    fireEvent.click(screen.getByText("simulate fail"));
    fireEvent.click(await screen.findByRole("button", { name: /try again/i }));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(/checking/i));
    expect(screen.getByTestId("turnstile-widget")).toBeInTheDocument();
  });

  it("goes straight to the fallback when no Turnstile site key is configured", () => {
    mockApi({ ok: true, body: LINKS });
    render(<FoundPanel item={null} siteKey="" emailDomain="example.com" />);

    expect(screen.getByText("found@example.com")).toBeInTheDocument();
    expect(screen.queryByTestId("turnstile-widget")).not.toBeInTheDocument();
  });

  it("renders no pill-shaped (rounded-full) element in the checking, ready and failed states", async () => {
    mockApi({ ok: true, body: LINKS });
    const { container } = renderPanel();
    expect(container.querySelector('[class*="rounded-full"]')).toBeNull();

    fireEvent.click(screen.getByText("simulate pass"));
    await screen.findByRole("link", { name: /whatsapp/i });
    expect(container.querySelector('[class*="rounded-full"]')).toBeNull();

    // siteKey="" skips Turnstile, so this render is the failed state.
    const failed = render(<FoundPanel item={null} siteKey="" emailDomain="example.com" />);
    expect(failed.container.querySelector('[class*="rounded-full"]')).toBeNull();
  });
});
