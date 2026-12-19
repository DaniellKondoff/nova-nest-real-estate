# Sources and rationale

The material behind the `write-characterisation-tests` skill, with where each part shows up in it. This skill is adapted from `write-bdd-scenarios` (itself adapted from emdeha/PersonalFinanceTracker, branch run-1), so the BDD sources in that skill's `references/sources.md` apply here too. "Not read" means I didn't re-read that source for this skill. Check it before you quote it.

## Characterisation tests

### Michael Feathers, "Working Effectively with Legacy Code", chapter 13 (not read)
- A characterisation test describes the actual behaviour of the code, not the intended behaviour. You write an assertion, let the code tell you what it really does, and record that. Used in: the opening paragraph, the stage 0 rule "get the actual outcome by reading the code", and the stage 3 rule "if a test fails, fix the test, never the code".
- Bugs found along the way are recorded, not fixed, while the safety net is being built. Used in: `quirk:` tests, and the plan's behaviour fixes after the refactor.

### Nova Nest refactoring plans
- `docs/1-features-manager-refactoring-plan.md`: the test rules (public entry point only; role, label and text queries; no mocks except MSW; outcomes, not calls; `quirk:`), the accessible-name prerequisite, and the speed budget. Used in: stages 1 and 3.
- `docs/2-admin-managers-refactoring-plan.md`: steps F1, C1-C4 and N1-N4, the quirk lists, the fake backend's required behaviour, the mutation gate (`break: 80`, ignorers, Bulgarian text mutants kept), and the rules for the executing agent (one step, then stop; CRLF; never commit). Used in: the stage table, stage 2 and stage 4.

## Discovering behaviour

### Liz Keogh, conversational patterns in BDD (fetched for the BDD skill)
https://lizkeogh.com/2011/09/22/conversational-patterns-in-bdd/
- Context questioning and outcome questioning. Used in: stage 0, where the answers come from the code instead of from a person.

### Matt Wynne, Example Mapping (fetched for the BDD skill)
https://cucumber.io/docs/bdd/example-mapping/
- Rules, examples, questions. Used in: stage 0. Rules become `describe` blocks and examples become tests.

### Dan North, "Introducing BDD" (fetched for the BDD skill)
https://dannorth.net/blog/introducing-bdd/
- One behaviour per test, named as a sentence. Used in: stage 3, rule 5.

## Tools

### Testing Library, guiding principles and query priority (not read)
- https://testing-library.com/docs/guiding-principles
- https://testing-library.com/docs/queries/about/#priority
- Tests that use the software the way a person does give more confidence and survive refactoring. Used in: stage 3, rules 1 and 2.

### MSW (not read)
https://mswjs.io/docs/philosophy
- Intercept at the network level, so the code under test keeps calling the real `fetch`. Used in: stage 2, and stage 3 rule 3.

### StrykerJS (not read)
- https://stryker-mutator.io/docs/stryker-js/configuration/ : `mutate`, `reporters`, `thresholds.break`, `ignorers`.
- https://stryker-mutator.io/docs/mutation-testing-elements/mutant-states-and-metrics/ : the mutation score counts survived and no-coverage mutants, and leaves out ignored ones. Used in: stage 4, where equivalent survivors still count against the score.
- Equivalent mutants are a known limit of mutation testing. They are written down, not hidden. Used in: stage 4's three categories.
