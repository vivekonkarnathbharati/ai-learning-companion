import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SummaryCard } from "@/components/SummaryCard";
import { TutorApp } from "@/components/TutorApp";
import { createInitialState } from "@/core/flow";

describe("TutorApp UI & Accessibility", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the visible practice problem, meters, and toggles the Concept Card", () => {
    render(<TutorApp />);

    expect(
      screen.getByText("PRACTICE PROBLEM — BINARY SEARCH")
    ).toBeInTheDocument();

    const arrayList = screen.getByRole("list", {
      name: /Sorted array with zero-based indices/i,
    });
    expect(within(arrayList).getByText("31")).toBeInTheDocument();

    expect(screen.getByText("Turns used: 0/3")).toBeInTheDocument();
    expect(screen.getByText("Hints used: 0/2")).toBeInTheDocument();

    const toggleBtn = screen.getByRole("button", {
      name: /Show Concept Card/i,
    });
    expect(toggleBtn).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/Learning Objective/i)).toBeInTheDocument();
  });

  it("handles empty submit, Show Solution, API error preservation, and reset", async () => {
    const initial = createInitialState();
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            state: {
              ...initial,
              turnsUsed: 1,
              messages: [
                {
                  id: "l1",
                  role: "learner",
                  content: "(empty submission)",
                  turnNumber: 1,
                },
                {
                  id: "t1",
                  role: "tutor",
                  content: "Your submission was empty.",
                  action: "REDIRECT",
                  turnNumber: 1,
                },
              ],
            },
            reply: "Your submission was empty.",
            action: "REDIRECT",
            isFallback: false,
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response("Gateway timeout", { status: 504 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            state: {
              ...initial,
              turnsUsed: 2,
              status: "completed",
              messages: [
                {
                  id: "l2",
                  role: "learner",
                  content: "Show Solution",
                  turnNumber: 2,
                },
                {
                  id: "t2",
                  role: "tutor",
                  content: "Here is the worked solution.",
                  action: "REVEAL_AND_SUMMARY",
                  turnNumber: 2,
                },
              ],
              summary: {
                label: "Getting Started",
                explanation: "You requested the worked solution.",
                nextStep: "Practice computing mid.",
                workedSolution: "Worked trace",
              },
            },
            reply: "Here is the worked solution.",
            action: "REVEAL_AND_SUMMARY",
            isFallback: false,
          }),
          { status: 200 }
        )
      );

    render(<TutorApp />);

    // 1. Empty submit is allowed and consumes 1 turn
    fireEvent.click(screen.getByRole("button", { name: /Submit Attempt/i }));
    await waitFor(() =>
      expect(screen.getByText("Turns used: 1/3")).toBeInTheDocument()
    );

    // 2. Non-JSON 504 error preserves typed input and does not burn a turn
    const textarea = screen.getByLabelText("Your Binary Search Explanation");
    fireEvent.change(textarea, { target: { value: "my draft answer" } });
    fireEvent.click(screen.getByRole("button", { name: /Submit Attempt/i }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toBeInTheDocument()
    );
    expect(textarea).toHaveValue("my draft answer");
    expect(screen.getByText("Turns used: 1/3")).toBeInTheDocument();

    // 3. Show Solution triggers immediately and displays Summary + Start New Run
    fireEvent.click(screen.getByRole("button", { name: /Show Solution/i }));
    await waitFor(() =>
      expect(screen.getByTestId("understanding-label")).toHaveTextContent(
        "Getting Started"
      )
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);

    // 4. Start New Run resets state
    fireEvent.click(screen.getByRole("button", { name: /Start New Run/i }));
    expect(screen.getByText("Turns used: 0/3")).toBeInTheDocument();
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

    const section = screen.getByRole("region", {
      name: /Understanding summary/i,
    });
    expect(document.activeElement).toBe(section);
    expect(screen.getByTestId("understanding-label")).toHaveTextContent(
      "Demonstrated Understanding"
    );

    fireEvent.click(screen.getByRole("button", { name: /Start New Run/i }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("steps through all 3 post-run trace iterations via Prev and Next", () => {
    render(
      <SummaryCard
        summary={{
          label: "Getting Started",
          explanation: "Solution revealed.",
          nextStep: "Practice computing mid.",
          workedSolution: "Worked trace",
        }}
        onReset={vi.fn()}
      />
    );

    expect(
      screen.getByText(/Post-Run Trace Stepper \(Iteration 1 of 3\)/i)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Next iteration/i }));
    expect(
      screen.getByText(/Post-Run Trace Stepper \(Iteration 2 of 3\)/i)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Previous iteration/i }));
    expect(
      screen.getByText(/Post-Run Trace Stepper \(Iteration 1 of 3\)/i)
    ).toBeInTheDocument();
  });

  it("switches between Binary Search and Ask Any Topic modes cleanly", () => {
    render(<TutorApp />);

    const bsBtn = screen.getByRole("button", { name: "Binary Search" });
    const anyBtn = screen.getByRole("button", { name: "Ask Any Topic" });
    expect(bsBtn).toHaveAttribute("aria-pressed", "true");
    expect(anyBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(anyBtn);
    expect(anyBtn).toHaveAttribute("aria-pressed", "true");
    expect(bsBtn).toHaveAttribute("aria-pressed", "false");
    expect(
      screen.getByText("OPEN PRACTICE — ANY CS OR CODING TOPIC")
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Your Question or Approach")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Add two numbers in C++" })
    );
    expect(screen.getByLabelText("Your Question or Approach")).toHaveValue(
      "How do I write a C++ program to add two numbers?"
    );

    fireEvent.click(bsBtn);
    expect(bsBtn).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByText("PRACTICE PROBLEM — BINARY SEARCH")
    ).toBeInTheDocument();
  });

  it("hides TraceStepper and allows copying custom worked solutions", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(
      <SummaryCard
        summary={{
          label: "Getting Started",
          explanation: "Worked solution shown.",
          nextStep: "Practice tracing input and output.",
          workedSolution: "int a, b; cin >> a >> b; cout << a + b;",
          isCustomTopic: true,
        }}
        onReset={vi.fn()}
      />
    );

    expect(
      screen.queryByText(/Post-Run Trace Stepper/i)
    ).not.toBeInTheDocument();

    const copyBtn = screen.getByRole("button", { name: /Copy worked solution/i });
    fireEvent.click(copyBtn);
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        "int a, b; cin >> a >> b; cout << a + b;"
      );
      expect(copyBtn).toHaveTextContent("Copied");
    });
  });
});
