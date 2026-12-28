# Instructions for agents working in this repository

Standing instruction from the owner (2026-12-23):

- This is a **single-user** application on the owner's laptop. It is **non-production** and **not distributed**. The owner holds every role.
- Do **not** ask for signatures, sign-offs, a second reader, an independent verifier or confirmations of roles.
- Do **not** add or carry governance "limitations" or caveats because of that (no independence, same-reader or approval notes). A verification that passes is recorded as `VERIFIED`.
- Keep paperwork to the minimum the code and tests need. Do not add new documents, gates or approval steps unless asked.
- Still say plainly when something is wrong: a bug, a wrong number, a failing test or a change in behaviour.

Standing instruction from the owner (2026-12-26):

- **Do not run the full test suite yourself.** The owner runs `npm run test:ci` and the false-green guard that reads its report. Run the typechecks, the focused test files and the build, then **give the owner the exact commands to execute and verify** the full-suite gate, and report the result they send back.
