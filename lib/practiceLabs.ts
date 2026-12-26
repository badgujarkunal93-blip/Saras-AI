export const labs = [
  {
    title: 'Sum an array',
    minutes: 15,
    example:
      'function solve(values) {\n  return values.reduce((sum, n) => sum + n, 0);\n}',
    brief:
      'Return the sum of all the numbers. An empty array should return zero.',
    hint: 'Start with zero and add each value once.',
    expected: [9, 0, -3],
  },
  {
    title: 'Count positive values',
    minutes: 20,
    example:
      'function solve(values) {\n  return values.filter(n => n > 0).length;\n}',
    brief: 'Count the elements strictly greater than zero.',
    hint: 'Increase a counter only when the current value is positive.',
    expected: [3, 0, 1],
  },
  {
    title: 'Find the range',
    minutes: 25,
    example:
      'function solve(values) {\n  if (!values.length) return 0;\n  return Math.max(...values) - Math.min(...values);\n}',
    brief:
      'Subtract the smallest number from the largest. Return zero for an empty array.',
    hint: 'Track the minimum and maximum in one pass.',
    expected: [3, 0, 7],
  },
];
