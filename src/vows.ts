export const vows = {
  reed: {
    name: 'Reed Watch',
    description: 'A successful parry restores 12 health as well as chi.',
    color: '#8ee2bc',
  },
  heron: {
    name: 'Storm Herons',
    description: 'Cut through foes as you dash. Each takes one light strike.',
    color: '#ffb879',
  },
} as const;

export type Vow = keyof typeof vows;
