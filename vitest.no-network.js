// Set up before each file that shares an engine (vitest.config.js). A few of
// them name cards without a fixture, and the lookup then went to the live
// Scryfall service. Its queue and its cooldown last as long as the worker, so
// one slow or refused answer could fail tests in the files that follow.
globalThis.fetch = () => Promise.reject(new Error('Tests that share an engine do not use the network.'))
