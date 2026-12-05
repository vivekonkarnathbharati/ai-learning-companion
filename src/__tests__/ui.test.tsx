import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SummaryCard } from "@/components/SummaryCard";
import { TutorApp } from "@/components/TutorApp";

describe("TutorApp UI & Accessibility", () => {
  it("renders the visible practice problem, counters, and toggles the Concept Card", () => {
    render(<TutorApp />);

    expect(screen.getByText(/Practice Problem — Binary Search/i)).toBeInTheDocument();
    expect(screen.getAllByText("31").length).toBe(3);
    expect(screen.getByText("Turns used: 0/3")).toBeInTheDocument();
    expect(screen.getByText("Hints used: 0/2")).toBeInTheDocument();

    const toggleBtn = screen.getByRole("button", { name: /Show Concept Card/i });
    expect(toggleBtn).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/Learning Objective/i)).toBeInTheDocument();
  });

  it("renders SummaryCard, moves focus to it, and triggers Start New Run", () => {
    const onReset = vi.fn();
    render(
      <SummaryCard
        summary={{
          label: "Demonstrated Understanding",
          explanation: "Correctly traced all iterations on Turn 1.",
          nextStep: "Try tracing a missing target.",
        }}
        onReset={onReset}
      />
    );

    const section = screen.getByRole("region", { name: /Understanding summary/i });
    expect(document.activeElement).toBe(section);
    expect(screen.getByText("Demonstrated Understanding")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Start New Run/i }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
