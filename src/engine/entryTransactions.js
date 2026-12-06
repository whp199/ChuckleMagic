// Runtime handlers live outside saved game data. Parked entry transactions
// carry only a registered key and the values needed to finish their effect.
const handlers = new Map();

export const entryTransactionContext = ctx => Object.fromEntries([
  'forceStackTriggers', 'deferTriggerAnnouncement', 'deferStateBasedActions', 'deferSpellDisposal', 'exileOnResolve', 'rebound', 'tokenEtbDepth'
].filter(key => ctx[key] !== undefined).map(key => [key, ctx[key]]));

export const parkEntryTransaction = (state, choice, transaction) => {
  const request = {...choice};
  for (const key of ['deferredBatch', 'deferredEntry', 'deferredMutation']) delete request[key];
  return {...state, pendingAsEntersChoice: {...request, deferredTransaction: transaction}};
};

export const parkEntryCloneTransaction = (state, choice, transaction) => {
  const rider = {...choice.rider, entryTransaction: transaction};
  delete rider.batchEntry;
  return {...state, pendingCardPick: {...choice, rider}};
};

export const registerEntryTransaction = (key, handler) => {
  handlers.set(key, handler);
};

export const resumeEntryTransaction = (state, transaction, ctx = {}) => {
  const handler = handlers.get(transaction?.resumeKey);
  if (!handler) throw new Error(`Unknown entry transaction: ${transaction?.resumeKey}`);
  return handler(state, transaction.payload, {...ctx, ...transaction.context});
};
