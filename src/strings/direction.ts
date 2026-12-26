// Isolates belong only in displayed text. Never copy or submit the formatted result.
export const isolate = (value: string) => value.startsWith('\u2068') && value.endsWith('\u2069') ? value : `\u2068${value}\u2069`;
export const ltr = (value: string) => `\u2066${value}\u2069`;

// Unicode Bidi_Control includes directional marks, embeddings, overrides and isolates.
export const cleanHandle = (value: string) => value.replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');

// Keep existing LTR labels unchanged unless the inserted name contains RTL text.
export const nameInLtr = (value: string) => /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/.test(value) ? isolate(value) : value;
