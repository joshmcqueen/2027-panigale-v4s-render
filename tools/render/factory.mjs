// Independent expectations for the rendered scene, UI and exported GLBs.
// The V4 only comes in red. The V4 S adds ten colors and two liveries.
export const finishes = {
  red: 'Ducati Red', yellow: 'Ducati Yellow', black: 'Thrilling Black',
  gp19: 'Racing Red GP19', aviator: 'Aviator Grey', arctic: 'Arctic White Silk',
  xanto: 'Arancio Xanto', belenus: 'Giallo Belenus', scandal: 'Verde Scandal',
  pasifae: 'Viola Pasifae', uranus: 'Blu Uranus', performance: 'Performance Livery', corse: 'Ducati Corse Livery',
};

export function expectedParts({ model, stance, carbon, race, plate }) {
  const base = model === 'v4';
  const road = plate && !race;
  return {
    tires: true, brakes: true, carbon, alloy: base && !carbon, forged: !base && !carbon,
    showa: base, forks: !base, sachs: base, ohlins: !base,
    titanium: race, stock: !race, mirrors: road, plate: road,
    kickstand: stance === 'side', paddock: stance === 'rear',
  };
}
