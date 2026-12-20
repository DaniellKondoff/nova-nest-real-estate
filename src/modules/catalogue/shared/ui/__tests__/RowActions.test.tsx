import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RowActions } from "../RowActions";

const ignore = () => {};

describe("RowActions", () => {
  it("shows what each button does on hover when tooltips are on", () => {
    render(<RowActions name="Център" withTooltips onEdit={ignore} onDelete={ignore} />);

    expect(screen.getByRole("button", { name: "Редактирай Център" })).toHaveAttribute("title", "Редактирай");
    expect(screen.getByRole("button", { name: "Изтрий Център" })).toHaveAttribute("title", "Изтрий");
  });

  it("has no tooltips by default", () => {
    render(<RowActions name="Къщи" onEdit={ignore} onDelete={ignore} />);

    expect(screen.getByRole("button", { name: "Редактирай Къщи" })).not.toHaveAttribute("title");
    expect(screen.getByRole("button", { name: "Изтрий Къщи" })).not.toHaveAttribute("title");
  });
});
