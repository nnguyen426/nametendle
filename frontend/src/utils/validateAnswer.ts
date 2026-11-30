import type { Answer } from '../types/answer'
import { calculateEditDistance } from './calculateEditDistance'

const MIN_FUZZY_MATCH_LENGTH = 6
const MAX_EDIT_DISTANCE = 1

export type ValidationResult =
  | { status: 'correct'; answer: Answer }
  | { status: 'duplicate' }
  | { status: 'incorrect' }

function normalizeAnswer(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/['’]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
}

function getNormalizedNames(answer: Answer): string[] {
  return [
    answer.name,
    ...(answer.aliases ?? [])
  ].map(normalizeAnswer)
}

function findMatchingAnswer(
  input: string,
  validAnswers: readonly Answer[]
): Answer | undefined {
  if (!input) {
    return undefined
  }

  // Prioritize exact matches.
  const exactMatches = validAnswers.filter((answer) =>
    getNormalizedNames(answer).includes(input)
  )

  if (exactMatches.length === 1) {
    return exactMatches[0]
  }

  // Reject ambiguous exact matches.
  if (exactMatches.length > 1) {
    return undefined
  }

  // Short inputs must match exactly.
  if (input.length < MIN_FUZZY_MATCH_LENGTH) {
    return undefined
  }

  const fuzzyMatches = validAnswers.filter((answer) =>
    getNormalizedNames(answer).some((name) => {
      if (name.length < MIN_FUZZY_MATCH_LENGTH) {
        return false
      }

      // Skip strings whose lengths differ too much.
      if (
        Math.abs(input.length - name.length) >
        MAX_EDIT_DISTANCE
      ) {
        return false
      }

      return (
        calculateEditDistance(input, name) <=
        MAX_EDIT_DISTANCE
      )
    })
  )

  // Accept only unambiguous fuzzy matches.
  return fuzzyMatches.length === 1
    ? fuzzyMatches[0]
    : undefined
}

export function validateAnswer(
  input: string,
  validAnswers: readonly Answer[],
  acceptedAnswers: readonly Answer[]
): ValidationResult {
  const normalizedInput = normalizeAnswer(input)

  const matchedAnswer = findMatchingAnswer(
    normalizedInput,
    validAnswers
  )

  if (!matchedAnswer) {
    return { status: 'incorrect' }
  }

  const isDuplicate = acceptedAnswers.some(
    (answer) => answer.id === matchedAnswer.id
  )

  if (isDuplicate) {
    return { status: 'duplicate' }
  }

  return {
    status: 'correct',
    answer: matchedAnswer
  }
}