# Refactoring

You own the contract. The structure changes; the behaviour does not. A missing feature or real bug you find on the way is separate work: finish the structural change first.

1. **Pin the behaviour first.** Trace the area, then write a characterization test, a snapshot or a script that captures what it does today. Type checks and lint are not a pin.
2. **Name the target shape:** the modules, types and calls it would have if built today. The reshape must delete branches or invalid states, not add indirection.
3. **Subtract before you add.** Delete dead code, one-caller wrappers and redundant checks before introducing the new shape.
4. **Move in small steps, each keeping the pin green.** When an internal API changes, move every caller and delete the old one in the same change. Search for renamed names in strings, prose and docs too.
5. **Prove nothing changed** by comparing old and new output on the real thing, not by "it compiles".
6. **Check it was worth it.** If the diff doesn't make some part easier to read, revert that part.

**Report:** the structure that changed, the pin, the proof, what became easier to read, what you reverted.
