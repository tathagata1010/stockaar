/**
 * The only login shortcut: on the developer's own computer, personal pages open without an account.
 * It is off in every build (NODE_ENV is "production" there) and off on Vercel whatever NODE_ENV says.
 * Nothing else may decide this; scripts/check-security.mts looks for copies.
 */
export const devLogin = process.env.NODE_ENV !== "production" && !process.env.VERCEL;
