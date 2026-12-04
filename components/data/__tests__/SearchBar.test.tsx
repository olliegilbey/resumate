import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SearchBar } from "../SearchBar";

describe("SearchBar", () => {
  it("is a text field labelled search", () => {
    render(<SearchBar value="" onChange={vi.fn()} />);
    expect(screen.getByRole("textbox", { name: "search" })).toBeInTheDocument();
  });

  it("should render with default placeholder", () => {
    render(<SearchBar value="" onChange={vi.fn()} />);
    expect(screen.getByPlaceholderText("Search experience...")).toBeInTheDocument();
  });

  it("should render with custom placeholder", () => {
    render(<SearchBar value="" onChange={vi.fn()} placeholder="Custom placeholder" />);
    expect(screen.getByPlaceholderText("Custom placeholder")).toBeInTheDocument();
  });

  it("uses the shared field look", () => {
    render(<SearchBar value="" onChange={vi.fn()} />);
    expect(screen.getByRole("textbox")).toHaveClass("rounded-key", "border-rule-2", "bg-sheet");
  });

  it("draws a solid focus outline (fieldClass alone leaves its style none)", () => {
    render(<SearchBar value="" onChange={vi.fn()} />);
    expect(screen.getByRole("textbox")).toHaveClass("focus:outline-solid", "focus:outline-2");
  });

  it("should display the current value", () => {
    render(<SearchBar value="test query" onChange={vi.fn()} />);
    expect(screen.getByDisplayValue("test query")).toBeInTheDocument();
  });

  it("should call onChange when typing", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SearchBar value="" onChange={onChange} />);

    const input = screen.getByPlaceholderText("Search experience...");
    await user.type(input, "test");

    // user.type triggers onChange for each character typed
    expect(onChange).toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledWith("t");
    expect(onChange).toHaveBeenCalledWith("e");
    expect(onChange).toHaveBeenCalledWith("s");
    expect(onChange).toHaveBeenCalledWith("t");
  });

  it("should show clear button when value is not empty", () => {
    render(<SearchBar value="search text" onChange={vi.fn()} />);
    expect(screen.getByLabelText("Clear search")).toBeInTheDocument();
  });

  it("should not show clear button when value is empty", () => {
    render(<SearchBar value="" onChange={vi.fn()} />);
    expect(screen.queryByLabelText("Clear search")).not.toBeInTheDocument();
  });

  it("should call onChange with empty string when clear button is clicked", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SearchBar value="some search" onChange={onChange} />);

    await user.click(screen.getByLabelText("Clear search"));

    expect(onChange).toHaveBeenCalledWith("");
  });

  it("returns focus to the field after clearing", async () => {
    const user = userEvent.setup();
    render(<SearchBar value="some search" onChange={vi.fn()} />);

    await user.click(screen.getByLabelText("Clear search"));

    expect(screen.getByRole("textbox")).toHaveFocus();
  });

  it("should apply custom className", () => {
    const { container } = render(
      <SearchBar value="" onChange={vi.fn()} className="custom-class" />,
    );
    expect(container.firstChild).toHaveClass("custom-class");
  });

  it("should call onBlur when input loses focus", async () => {
    const user = userEvent.setup();
    const onBlur = vi.fn();
    render(<SearchBar value="test" onChange={vi.fn()} onBlur={onBlur} />);

    const input = screen.getByPlaceholderText("Search experience...");
    await user.click(input);
    await user.tab(); // blur

    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it("should not fail when onBlur is not provided", async () => {
    const user = userEvent.setup();
    render(<SearchBar value="test" onChange={vi.fn()} />);

    const input = screen.getByPlaceholderText("Search experience...");
    await user.click(input);
    await user.tab(); // blur

    // Should not throw
  });
});
