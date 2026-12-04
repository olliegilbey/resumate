import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";

import { Field, fieldClass, selectClass } from "../ui/Field";

describe("Field", () => {
  it("labels the child and shows the hint, linked by aria-describedby", () => {
    render(
      <Field label="Email" htmlFor="email" hint="We reply within a day">
        <input id="email" className={fieldClass} />
      </Field>,
    );
    const input = screen.getByLabelText("Email");
    expect(input).toHaveAttribute("aria-describedby", "email-hint");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(screen.getByText("We reply within a day")).toHaveAttribute("id", "email-hint");
  });

  it("replaces the hint with the error and marks the child invalid", () => {
    render(
      <Field label="Email" htmlFor="email" hint="A hint" error="Enter a valid email">
        <input id="email" />
      </Field>,
    );
    const input = screen.getByLabelText("Email");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", "email-hint");
    expect(screen.getByText("Enter a valid email")).toHaveAttribute("id", "email-hint");
    expect(screen.queryByText("A hint")).toBeNull();
  });

  it("keeps an aria-describedby the child already has", () => {
    render(
      <Field label="Name" htmlFor="name" hint="Hint">
        <input id="name" aria-describedby="other" />
      </Field>,
    );
    expect(screen.getByLabelText("Name")).toHaveAttribute("aria-describedby", "other name-hint");
  });

  it("adds no description when there is neither hint nor error", () => {
    render(
      <Field label="Name" htmlFor="name">
        <input id="name" />
      </Field>,
    );
    expect(screen.getByLabelText("Name")).not.toHaveAttribute("aria-describedby");
  });

  it("treats an empty error as no error", () => {
    render(
      <Field label="Name" htmlFor="name" hint="Hint" error="">
        <input id="name" />
      </Field>,
    );
    const input = screen.getByLabelText("Name");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(screen.getByText("Hint")).toHaveAttribute("aria-live", "polite");
  });

  it("selectClass extends fieldClass for a select", () => {
    render(
      <Field label="Role" htmlFor="role">
        <select id="role" className={selectClass}>
          <option>GTM Engineer</option>
        </select>
      </Field>,
    );
    const select = screen.getByLabelText("Role");
    for (const cls of fieldClass.split(" ")) expect(select).toHaveClass(cls);
  });

  it("focus sets an explicit solid outline, so outline-none cannot hide it", () => {
    // outline-none sets --tw-outline-style: none, and focus:outline-2 alone reads that
    // variable; the focus state must name its own style.
    for (const cls of [
      "outline-none",
      "focus:outline-solid",
      "focus:outline-2",
      "focus:outline-blue",
    ]) {
      expect(fieldClass.split(" ")).toContain(cls);
      expect(selectClass.split(" ")).toContain(cls);
    }
  });
});
