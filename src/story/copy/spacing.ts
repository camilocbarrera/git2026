const CJK_END = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]$/u
const CJK_START = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u

/**
 * Chinese and Japanese copy puts a space around Latin names ("Pull Shark 最高") but none between two CJK words, so a
 * name that is itself CJK, like the private-repo label, must sit flush. `spaceAfter(name)` goes before CJK text that
 * follows the name; `spaceBefore(name)` after CJK text that precedes it.
 */
export const spaceAfter = (name: string) => (CJK_END.test(name) ? name : `${name} `)

export const spaceBefore = (name: string) => (CJK_START.test(name) ? name : ` ${name}`)
