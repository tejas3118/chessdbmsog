const WOOD_GRAIN = 'repeating-linear-gradient(8deg, transparent 0 3px, rgba(75, 38, 14, .13) 4px, transparent 5px 9px), repeating-linear-gradient(96deg, rgba(255, 231, 185, .12) 0 2px, transparent 3px 15px)';
const STONE_GRAIN = 'repeating-radial-gradient(ellipse at 20% 40%, rgba(255,255,255,.18) 0 1px, rgba(30,35,38,.12) 2px, transparent 3px 7px)';
const MARBLE = 'linear-gradient(135deg, transparent 27%, rgba(255,255,255,.22) 29%, transparent 32% 64%, rgba(54,45,36,.12) 66%, transparent 69%), linear-gradient(30deg, transparent 40%, rgba(255,255,255,.13) 43%, transparent 47%)';

export const BOARD_THEMES = {
  green: { light: '#eeeed2', dark: '#769656', label: 'Green' },
  wood: { light: '#ecd4b4', dark: '#b58863', label: 'Wood', texture: WOOD_GRAIN },
  tan: { light: '#edd6b0', dark: '#b88762', label: 'Tan' },
  ice_blue: { light: '#e8edf2', dark: '#7b9bb8', label: 'Ice Blue', texture: MARBLE },
  dark: { light: '#706e6a', dark: '#4b4946', label: 'Dark' },
  blue: { light: '#f1f3f5', dark: '#5894e8', label: 'Blue' },
  pink: { light: '#f3edef', dark: '#dd8da0', label: 'Pink' },
  purple: { light: '#e8e0f5', dark: '#8b72be', label: 'Purple' },
  legacy_slate: { light: '#677587', dark: '#27313e', label: 'Navy Slate', texture: MARBLE },
  legacy_stripes: { light: '#d2d1c8', dark: '#797a74', label: 'Grey Stripes', texture: 'repeating-linear-gradient(135deg, transparent 0 3px, rgba(32,35,32,.32) 3px 5px)' },
  legacy_walnut: { light: '#bb9973', dark: '#79543b', label: 'Walnut', texture: WOOD_GRAIN },
  legacy_pale_blue: { light: '#e8eef0', dark: '#bfd4e0', label: 'Pale Blue' },
  legacy_granite: { light: '#d7d7d2', dark: '#a5a8a5', label: 'Light Granite', texture: STONE_GRAIN },
  legacy_stone: { light: '#777975', dark: '#373b3a', label: 'Dark Stone', texture: STONE_GRAIN },
  legacy_orange: { light: '#efc49a', dark: '#be6933', label: 'Orange', texture: WOOD_GRAIN },
  legacy_green: { light: '#f1f2e7', dark: '#72a044', label: 'White / Green' },
  legacy_marble: { light: '#d9d0b9', dark: '#908a78', label: 'Beige Marble', texture: MARBLE },
  legacy_bevel: { light: '#888985', dark: '#62635f', label: 'Bevelled Grey', texture: 'linear-gradient(135deg, rgba(255,255,255,.2), transparent 25% 75%, rgba(0,0,0,.18))' },
  legacy_metal: { light: '#c7c9c8', dark: '#858989', label: 'Brushed Metal', texture: 'repeating-linear-gradient(0deg, transparent 0 2px, rgba(255,255,255,.18) 3px, transparent 4px 6px)' },
  legacy_forest: { light: '#edf1e7', dark: '#397250', label: 'White / Dark Green', texture: MARBLE },
  legacy_red_wood: { light: '#d29a64', dark: '#85412d', label: 'Red Wood', texture: WOOD_GRAIN },
  legacy_burl: { light: '#d8a66c', dark: '#91582f', label: 'Burl Wood', texture: 'repeating-radial-gradient(ellipse at 30% 60%, transparent 0 3px, rgba(82,38,13,.19) 4px 5px, transparent 6px 9px)' },
  legacy_cream_blue: { light: '#e9e6cd', dark: '#57799c', label: 'Cream / Blue' },
};

export const LEGACY_BOARD_KEYS = Object.keys(BOARD_THEMES).filter((key) => key.startsWith('legacy_'));

