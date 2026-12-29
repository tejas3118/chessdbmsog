import { useMemo } from 'react';
import { createAvatar } from '@dicebear/core';
import { avataaars } from '@dicebear/collection';

const COACH_PRESETS = {
  Pip: {
    skinColor: ['f8d25c'],
    top: ['shortRound'],
    hairColor: ['4a312c'],
    clothing: ['collarAndSweater'],
    clothesColor: ['65c9ff'],
    accessories: ['round'],
    accessoriesProbability: 100,
    facialHairProbability: 0,
  },
  Rohan: {
    skinColor: ['d08b5b'],
    top: ['shortCurly'],
    hairColor: ['2c1b18'],
    clothing: ['hoodie'],
    clothesColor: ['ff5c5c'],
    accessoriesProbability: 0,
    facialHair: ['beardLight'],
    facialHairProbability: 100,
  },
  Tara: {
    skinColor: ['ffdbb4'],
    top: ['longButNotTooLong'],
    hairColor: ['a55728'],
    clothing: ['blazerAndShirt'],
    clothesColor: ['ff488e'],
    accessoriesProbability: 0,
    facialHairProbability: 0,
  },
  Nyx: {
    skinColor: ['edb98a'],
    top: ['bob'],
    hairColor: ['2c1b18'],
    clothing: ['graphicShirt'],
    clothesColor: ['929598'],
    accessories: ['wayfarers'],
    accessoriesProbability: 100,
    facialHairProbability: 0,
  },
  Viktor: {
    skinColor: ['ffdbb4'],
    top: ['shortFlat'],
    hairColor: ['b58143'],
    clothing: ['blazerAndSweater'],
    clothesColor: ['3c4f5c'],
    accessoriesProbability: 0,
    facialHair: ['beardMedium'],
    facialHairProbability: 100,
  },
  'Professor Iyer': {
    skinColor: ['ae5d29'],
    top: ['sides'],
    hairColor: ['e8e1e1'],
    clothing: ['shirtCrewNeck'],
    clothesColor: ['25557c'],
    accessories: ['prescription02'],
    accessoriesProbability: 100,
    facialHair: ['moustacheFancy'],
    facialHairProbability: 100,
  },
  Meera: {
    skinColor: ['ae5d29'],
    top: ['curly'],
    hairColor: ['2c1b18'],
    clothing: ['sweater'],
    clothesColor: ['f8d25c'],
    accessoriesProbability: 0,
    facialHairProbability: 0,
  },
  Kabir: {
    skinColor: ['d08b5b'],
    top: ['hat'],
    hairColor: ['2c1b18'],
    clothing: ['overall'],
    clothesColor: ['a7ffc4'],
    accessoriesProbability: 0,
    facialHair: ['beardMajestic'],
    facialHairProbability: 100,
  },
};

const MOOD_OVERRIDES = {
  neutral: {
    eyes: ['default'],
    eyebrows: ['defaultNatural'],
    mouth: ['default'],
  },
  happy: {
    eyes: ['happy'],
    eyebrows: ['raisedExcitedNatural'],
    mouth: ['smile'],
  },
  shocked: {
    eyes: ['surprised'],
    eyebrows: ['upDownNatural'],
    mouth: ['screamOpen'],
  },
};

export function CoachAvatar({ color = '#4a7c59', name = 'Pip', mood = 'neutral', size = 72 }) {
  const dataUri = useMemo(() => {
    const preset = COACH_PRESETS[name] || COACH_PRESETS.Pip;
    const expr = MOOD_OVERRIDES[mood] || MOOD_OVERRIDES.neutral;
    const avatar = createAvatar(avataaars, {
      seed: name,
      backgroundColor: [color.replace('#', '')],
      ...preset,
      ...expr,
    });
    return avatar.toDataUri();
  }, [name, mood, color]);

  return (
    <img
      src={dataUri}
      alt={`${name} avatar`}
      width={size}
      height={size}
      style={{ borderRadius: 10, flexShrink: 0, display: 'block' }}
    />
  );
}
