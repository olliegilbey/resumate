import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";

import { Field, fieldClass } from "../ui/Field";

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
});
